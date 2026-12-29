export type ChatAttachmentFile = Pick<File, "type" | "size">;
export declare const MAX_CHAT_ATTACHMENT_BYTES: number;
export declare const CHAT_ATTACHMENT_ACCEPT: string;
export declare function validateChatAttachment(file: ChatAttachmentFile): string | null;
export declare function sanitizeAttachmentName(name: string): string;
export declare function buildDirectAttachmentPath(userId: string, requestId: string, fileName: string): string;
export declare function buildGroupAttachmentPath(groupId: string, userId: string, requestId: string, fileName: string): string;
