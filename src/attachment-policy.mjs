const supportedTypes = [
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "video/mp4", "video/webm",
  "audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a",
  "audio/aac", "audio/x-aac", "audio/wav", "audio/x-wav", "audio/wave",
  "audio/ogg", "audio/webm"
];

export const MAX_CHAT_ATTACHMENT_BYTES = 25 * 1024 * 1024;
export const CHAT_ATTACHMENT_ACCEPT = supportedTypes.join(",");
const supportedTypeSet = new Set(supportedTypes);

export function validateChatAttachment(file) {
  if (!supportedTypeSet.has(file.type)) {
    return "This file type is not supported. Attach an image, video or audio file.";
  }
  if (file.size > MAX_CHAT_ATTACHMENT_BYTES) {
    return "Attachments must be 25 MB or smaller.";
  }
  return null;
}

export function sanitizeAttachmentName(name) {
  return String(name).normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "_").slice(-100) || "attachment";
}

export function buildDirectAttachmentPath(userId, requestId, fileName) {
  return `messages/${userId}/${requestId}-${sanitizeAttachmentName(fileName)}`;
}

export function buildGroupAttachmentPath(groupId, userId, requestId, fileName) {
  return `group-messages/${groupId}/${userId}/${requestId}-${sanitizeAttachmentName(fileName)}`;
}
