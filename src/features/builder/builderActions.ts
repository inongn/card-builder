import { characterSession } from '../../app/characterSession';
import type { SlotFill } from '../../app/characterSession';
import { runtime } from '../../app/runtime';
import type { LogicalPath } from '../../engine/recipe';
import type { SlotFillRequest } from './slotMatching';

/**
 * What the builder does to the session. Stable functions (not recreated per render), addressing slots and
 * inputs by logical path.
 */
export const builderActions = {
    fillSlot: (path: LogicalPath, propertyId: string): void => characterSession.fillSlot(path, propertyId),
    clearSlot: (path: LogicalPath): void => characterSession.clearSlot(path),
    /** Applies fills and clears (null `propertyId`) with a single rebuild. */
    batchFill: (fills: readonly SlotFillRequest[]): void => {
        if (fills.length === 0) return;
        const batch: SlotFill[] = fills.map(({ logicalPath, propertyId }) => ({ path: logicalPath, propertyId: propertyId || null }));
        characterSession.batchFill(batch);
    },
    setInput: (path: LogicalPath, value: unknown): void => characterSession.setInput(path, value),
    getSlotOptions: (slot: unknown): Array<Record<string, unknown>> => characterSession.getSlotOptions(slot),
    getProperty: (id: string): Record<string, unknown> | null | undefined => runtime.library?.getProperty(id),
};
