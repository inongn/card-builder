import { useMemo, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { TextField } from 'mdui/components/text-field.js';
import jsyaml from 'js-yaml';
import type { PropertyIndex } from '../../app/propertyIndex';
import { MduiSelect } from '../../ui/MduiSelect';
import { useFlash } from '../../ui/useFlash';
import { highlightYAML } from './yamlHighlight';

import 'mdui/components/text-field.js';
import 'mdui/components/select.js';
import 'mdui/components/menu-item.js';
import 'mdui/components/button.js';
import 'mdui/components/divider.js';
import 'mdui/components/icon.js';
import 'mdui/components/card.js';

type Obj = Record<string, unknown>;

/** A library property or one of its (nested) children, with the fields the explorer derives. */
interface ExplorerProperty extends Obj {
    id: string;
    /** Dot-joined ids from the top-level property down to this one. */
    fullId: string;
    parentId: string | null;
    name?: string;
    type?: string;
    tags?: string | string[];
    description?: unknown;
    priority: unknown;
}

interface Filters {
    searchTerm: string;
    selectedType: string;
    selectedTag: string;
    nodeScope: 'all' | 'top' | 'child';
}

const NO_FILTERS: Filters = { searchTerm: '', selectedType: 'all', selectedTag: 'all', nodeScope: 'all' };

const tagsOf = (p: ExplorerProperty): string[] => (p.tags ? (Array.isArray(p.tags) ? p.tags : [p.tags]) : []);

/** The property as the user copies or views it: without the fields the explorer added. */
const sourceOf = (p: ExplorerProperty): Obj => {
    const clean: Obj = { ...p };
    delete clean.parentId;
    delete clean.fullId;
    return clean;
};

const camelCase = (str: unknown): string => {
    if (!str) return '';
    return String(str)
        .replace(/[^a-zA-Z0-9\s-_]/g, '')
        .trim()
        .split(/[-_\s]+/)
        .map((word, index) =>
            index === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        )
        .join('');
};

/** Every property of the library, children included, with display defaults filled in. */
function collectProperties(library: PropertyIndex): ExplorerProperty[] {
    const result: ExplorerProperty[] = [];
    const seenIds = new Set<string>();

    const add = (p: unknown, parentId: string | null = null, childIndex = 0) => {
        if (!p || typeof p !== 'object') return;
        const node = p as Obj;

        const propId = (node.id as string) || (node.name ? camelCase(node.name) : (node.target ? `${String(node.target).replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 30)}_${childIndex}` : `item_${childIndex}`));
        const fullId = parentId ? `${parentId}.${propId}` : propId;

        const pCopy: ExplorerProperty = { ...node, id: propId, fullId, parentId, priority: node.priority };
        if (pCopy.priority === undefined) pCopy.priority = 0;

        if (pCopy.type === 'Activity') {
            pCopy.time = pCopy.time || 'free action';
            pCopy.range = pCopy.range || 'self';
            pCopy.duration = pCopy.duration || 'instantaneous';
            pCopy.resource = pCopy.resource || '';
        } else if (pCopy.type === 'Input') {
            pCopy.value = (pCopy.value !== undefined && pCopy.value !== null) ? pCopy.value : pCopy.default;
        } else if (pCopy.type === 'Meta') {
            pCopy.value = pCopy.value || pCopy.default;
        } else if (pCopy.type === 'Extra') {
            pCopy.name = pCopy.name || (pCopy.id ? `${pCopy.id}.name` : '');
            pCopy.description = pCopy.description || (pCopy.id ? `${pCopy.id}.description` : '');
            pCopy.target = pCopy.target || pCopy.id;
        }

        const key = pCopy.fullId || pCopy.name || `anonymous_${seenIds.size}`;
        if (key && !seenIds.has(key)) {
            seenIds.add(key);
            result.push(pCopy);
        }

        if (Array.isArray(node.children)) {
            node.children.forEach((child: unknown, idx: number) => {
                if (child && typeof child === 'object' && (child as Obj).type !== 'Reference') add(child, fullId, idx);
            });
        }
    };

    library.properties.forEach(p => add(p));
    return result;
}

const TYPE_BADGES = new Set(['Activity', 'Input', 'Meta', 'Extra', 'Slot']);
const getTypeBadgeClass = (type: string | undefined): string =>
    type && TYPE_BADGES.has(type) ? `prop-type-badge prop-type-badge--${type.toLowerCase()}` : 'prop-type-badge';

export default function PropertyExplorer({ library }: { library: PropertyIndex | null }) {
    // Pending filter states
    const [pendingSearchTerm, setPendingSearchTerm] = useState('');
    const [pendingSelectedType, setPendingSelectedType] = useState('all');
    const [pendingSelectedTag, setPendingSelectedTag] = useState('all');
    const [pendingNodeScope, setPendingNodeScope] = useState<Filters['nodeScope']>('all');

    // Applied filter state (only updated on "Filter" click)
    const [isLoaded, setIsLoaded] = useState(false);
    const [appliedFilters, setAppliedFilters] = useState<Filters>(NO_FILTERS);

    const [expandedPropertyId, setExpandedPropertyId] = useState<string | null>(null);
    const [copiedId, flashCopied] = useFlash<string | null>(null, 2000);
    const [showRawYAML, setShowRawYAML] = useState<Record<string, boolean>>({});

    const allProperties = useMemo(() => (library ? collectProperties(library) : []), [library]);

    const uniqueTypes = useMemo(() => {
        const types = new Set<string>();
        allProperties.forEach(p => {
            if (p.type) types.add(p.type);
        });
        return Array.from(types).sort();
    }, [allProperties]);

    const uniqueTags = useMemo(() => {
        const tags = new Set<string>();
        allProperties.forEach(p => tagsOf(p).forEach(t => tags.add(t)));
        return Array.from(tags).sort();
    }, [allProperties]);

    // Compute filtered list based on applied filters when loaded
    const filteredProperties = useMemo(() => {
        if (!isLoaded) return [];

        let list = allProperties;
        const { searchTerm, selectedType, selectedTag, nodeScope } = appliedFilters;

        // Node scope filter
        if (nodeScope === 'top') {
            list = list.filter(p => !p.parentId);
        } else if (nodeScope === 'child') {
            list = list.filter(p => !!p.parentId);
        }
        
        if (searchTerm) {
            const lowerSearch = searchTerm.toLowerCase();
            list = list.filter(p => {
                if (p.id && String(p.id).toLowerCase().includes(lowerSearch)) return true;
                if (p.fullId && String(p.fullId).toLowerCase().includes(lowerSearch)) return true;
                if (p.name && p.name.toLowerCase().includes(lowerSearch)) return true;
                if (typeof p.description === 'string' && p.description.toLowerCase().includes(lowerSearch)) return true;
                
                const clean: Obj = { ...p };
                delete clean.fullId;
                delete clean.parentId;
                delete clean.children;
                try {
                    return JSON.stringify(clean).toLowerCase().includes(lowerSearch);
                } catch {
                    return false;
                }
            });
        }
        
        if (selectedType && selectedType !== 'all') {
            list = list.filter(p => p.type === selectedType);
        }
        
        if (selectedTag && selectedTag !== 'all') {
            list = list.filter(p => tagsOf(p).includes(selectedTag));
        }
        
        return [...list].sort((a, b) => (a.name || a.id || '').localeCompare(b.name || b.id || ''));
    }, [allProperties, isLoaded, appliedFilters]);

    const handleApplyFilter = () => {
        setAppliedFilters({
            searchTerm: pendingSearchTerm,
            selectedType: pendingSelectedType,
            selectedTag: pendingSelectedTag,
            nodeScope: pendingNodeScope
        });
        setIsLoaded(true);
    };

    const handleResetFilters = () => {
        setPendingSearchTerm('');
        setPendingSelectedType('all');
        setPendingSelectedTag('all');
        setPendingNodeScope('all');
        setAppliedFilters(NO_FILTERS);
        setIsLoaded(false);
    };

    const handleCopyYAML = async (p: ExplorerProperty, e?: MouseEvent) => {
        if (e) e.stopPropagation();
        try {
            await navigator.clipboard.writeText(jsyaml.dump(sourceOf(p), { indent: 2, lineWidth: -1 }));
            flashCopied(p.fullId || p.id || p.name || null);
        } catch (err) {
            console.error('Failed to copy YAML', err);
        }
    };

    const toggleRawYAML = (propId: string, e?: MouseEvent) => {
        if (e) e.stopPropagation();
        setShowRawYAML(prev => ({
            ...prev,
            [propId]: !prev[propId]
        }));
    };

    return (
        <div className="prop-explorer-panel">
            {/* Filters Row */}
            <div className="prop-filter-bar">
                <mdui-text-field
                    label="Filter by name, ID or details..."
                    value={pendingSearchTerm}
                    onInput={(e) => setPendingSearchTerm((e.target as TextField).value)}
                    onKeyDown={(e: KeyboardEvent) => {
                        if (e.key === 'Enter') handleApplyFilter();
                    }}
                    clearable
                >
                    <mdui-icon slot="icon" name="search"></mdui-icon>
                </mdui-text-field>
                <div className="prop-filter-row">
                    <MduiSelect
                        label="Node Scope"
                        value={pendingNodeScope}
                        onCommit={value => setPendingNodeScope(value as Filters['nodeScope'])}
                        className="flex-1"
                    >
                        <mdui-menu-item value="all">All Nodes</mdui-menu-item>
                        <mdui-menu-item value="top">Top Level Only</mdui-menu-item>
                        <mdui-menu-item value="child">Child Nodes Only</mdui-menu-item>
                    </MduiSelect>
                    <MduiSelect
                        label="Filter Type"
                        value={pendingSelectedType}
                        onCommit={setPendingSelectedType}
                        className="flex-1"
                    >
                        <mdui-menu-item value="all">All Types</mdui-menu-item>
                        {uniqueTypes.map(t => (
                            <mdui-menu-item key={t} value={t}>{t}</mdui-menu-item>
                        ))}
                    </MduiSelect>
                    <MduiSelect
                        label="Filter Tag"
                        value={pendingSelectedTag}
                        onCommit={setPendingSelectedTag}
                        className="flex-1"
                    >
                        <mdui-menu-item value="all">All Tags</mdui-menu-item>
                        {uniqueTags.map(t => (
                            <mdui-menu-item key={t} value={t}>{t}</mdui-menu-item>
                        ))}
                    </MduiSelect>
                </div>
                <div className="prop-filter-actions">
                    <mdui-button
                        variant="filled"
                        icon="filter_list"
                        onClick={handleApplyFilter}
                        className="prop-filter-actions__apply"
                    >
                        Filter
                    </mdui-button>
                    {(isLoaded || pendingSearchTerm || pendingSelectedType !== 'all' || pendingSelectedTag !== 'all' || pendingNodeScope !== 'all') && (
                        <mdui-button
                            variant="outlined"
                            icon="clear_all"
                            onClick={handleResetFilters}
                        >
                            Reset
                        </mdui-button>
                    )}
                </div>
            </div>

            {/* Found Properties Count */}
            {isLoaded ? (
                <div className="prop-results-meta">
                    <span>Found {filteredProperties.length} Properties</span>
                    <span className="prop-results-clear" onClick={handleResetFilters}>
                        Clear Filters
                    </span>
                </div>
            ) : (
                <div className="prop-results-meta">
                    <span>Set filter criteria above and click Filter</span>
                </div>
            )}

            {/* Property Cards List */}
            <div className="property-explorer-scrollable">
                {!isLoaded ? (
                    <div className="prop-empty-state">
                        <mdui-icon name="filter_alt" className="prop-empty-state__icon"></mdui-icon>
                        <div>Set filters above and click <strong>Filter</strong> to view properties.</div>
                    </div>
                ) : filteredProperties.length === 0 ? (
                    <div className="prop-empty-state">
                        No property items found matching your filters.
                    </div>
                ) : (
                    filteredProperties.map(p => {
                        const propId = p.fullId || p.id || p.name || 'unnamed';
                        const isExpanded = expandedPropertyId === propId;
                        
                        return (
                            <mdui-card
                                key={propId}
                                variant="outlined"
                                className={`prop-list-item surface-card ${isExpanded ? 'selected' : ''}`}
                            >
                                {/* Header Toggle Area */}
                                <div 
                                    className="prop-list-item__inner property-card-header"
                                    onClick={() => setExpandedPropertyId(isExpanded ? null : propId)}
                                >
                                    <div className="prop-list-item__info">
                                        <div className="prop-list-item__name">
                                            {p.name || p.id}
                                        </div>
                                        <div className="prop-list-item__id">
                                            ID: {propId}
                                        </div>
                                        <div className="prop-list-item__tags">
                                            {p.parentId ? `Parent Scope: ${p.parentId}` : 'Top Level Node'}
                                        </div>
                                    </div>
                                    <div className="prop-list-item__actions">
                                        <span className={getTypeBadgeClass(p.type)}>
                                            {p.type}
                                        </span>
                                        <mdui-button-icon
                                            icon={isExpanded ? "expand_less" : "expand_more"}
                                            className="prop-list-item__expand-pointer"
                                        ></mdui-button-icon>
                                    </div>
                                </div>

                                {/* Expanded Detail Panel */}
                                {isExpanded && (
                                    <div 
                                        className="prop-detail-panel"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <mdui-divider></mdui-divider>

                                        {/* Structured Details Table */}
                                        <table className="property-details-table">
                                            <tbody>
                                                <tr>
                                                    <th>Type</th>
                                                    <td>{p.type}</td>
                                                </tr>
                                                <tr>
                                                    <th>Priority</th>
                                                    <td>{String(p.priority)}</td>
                                                </tr>
                                                {p.type === 'Activity' && (
                                                    <>
                                                        <tr>
                                                            <th>Execution Time</th>
                                                            <td>{String(p.time)}</td>
                                                        </tr>
                                                        <tr>
                                                            <th>Range</th>
                                                            <td>{String(p.range)}</td>
                                                        </tr>
                                                        <tr>
                                                            <th>Duration</th>
                                                            <td>{String(p.duration)}</td>
                                                        </tr>
                                                        {p.resource && (
                                                            <tr>
                                                                <th>Resource Cost</th>
                                                                <td>{String(p.resource)}</td>
                                                            </tr>
                                                        )}
                                                    </>
                                                )}
                                                {(p.type === 'Input' || p.type === 'Meta') && (
                                                    <>
                                                        <tr>
                                                            <th>Default Value</th>
                                                            <td>{p.default !== undefined ? String(p.default) : 'None'}</td>
                                                        </tr>
                                                        {p.value !== undefined && (
                                                            <tr>
                                                                <th>Current Value</th>
                                                                <td>{String(p.value)}</td>
                                                            </tr>
                                                        )}
                                                    </>
                                                )}
                                                {Boolean(p.description) && (
                                                    <tr>
                                                        <th>Description</th>
                                                        <td>{String(p.description)}</td>
                                                    </tr>
                                                )}
                                                {p.tags && (
                                                    <tr>
                                                        <th>Tags</th>
                                                        <td>
                                                            <div className="option-card-chips">
                                                                {tagsOf(p).map(t => (
                                                                    <span key={t} className="context-chip">{t}</span>
                                                                ))}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>

                                        {/* Bottom Action buttons */}
                                        <div className="debug-action-row">
                                            <mdui-button
                                                variant="tonal"
                                                icon="content_copy"
                                                onClick={(e: MouseEvent) => handleCopyYAML(p, e)}
                                            >
                                                {copiedId === propId ? "Copied!" : "Copy YAML"}
                                            </mdui-button>
                                            <mdui-button
                                                variant="outlined"
                                                icon={showRawYAML[propId] ? "visibility_off" : "visibility"}
                                                onClick={(e: MouseEvent) => toggleRawYAML(propId, e)}
                                            >
                                                {showRawYAML[propId] ? "Hide Source" : "View Source"}
                                            </mdui-button>
                                        </div>

                                        {/* Raw Source Collapsible Code Block */}
                                        {showRawYAML[propId] && (
                                            <div className="debug-code-viewer">
                                                <pre 
                                                    className="debug-code-pre"
                                                    dangerouslySetInnerHTML={{ __html: highlightYAML(jsyaml.dump(sourceOf(p), { indent: 2, lineWidth: -1 })) }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </mdui-card>
                        );
                    })
                )}
            </div>
        </div>
    );
}
