/**
 * Defects that exist in the data today: these errors are downgraded to warnings (matched by diagnostic code +
 * file + exact message). Anything NOT listed here fails the build. Empty: every known defect has been fixed.
 */
export interface KnownIssue {
    code: string;
    file: string;
    message: string;
}

export const KNOWN_ISSUES: readonly KnownIssue[] = [];
