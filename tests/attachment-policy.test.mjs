import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_ATTACHMENT_ACCEPT,
  MAX_CHAT_ATTACHMENT_BYTES,
  buildDirectAttachmentPath,
  buildGroupAttachmentPath,
  sanitizeAttachmentName,
  validateChatAttachment
} from "../src/attachment-policy.mjs";

const supportedTypes = CHAT_ATTACHMENT_ACCEPT.split(",");

test("accepts every configured image, video and audio MIME type at the 25 MB limit", () => {
  for (const type of supportedTypes) {
    assert.equal(validateChatAttachment({ type, size: MAX_CHAT_ATTACHMENT_BYTES }), null, type);
  }
});

test("rejects unsupported MIME types", () => {
  assert.match(validateChatAttachment({ type: "application/pdf", size: 1 }), /file type is not supported/);
  assert.match(validateChatAttachment({ type: "", size: 1 }), /file type is not supported/);
});

test("rejects attachments larger than 25 MB and accepts the exact boundary", () => {
  assert.equal(validateChatAttachment({ type: "image/png", size: MAX_CHAT_ATTACHMENT_BYTES }), null);
  assert.match(validateChatAttachment({ type: "image/png", size: MAX_CHAT_ATTACHMENT_BYTES + 1 }), /25 MB or smaller/);
});

test("sanitizes path separators and unsupported filename characters", () => {
  assert.equal(sanitizeAttachmentName("../../my photo?.png"), ".._.._my_photo_.png");
  assert.equal(sanitizeAttachmentName(""), "attachment");
});

test("builds direct attachment paths scoped to the sender", () => {
  assert.equal(
    buildDirectAttachmentPath("user-1", "request-1", "voice note.mp3"),
    "messages/user-1/request-1-voice_note.mp3"
  );
});

test("builds group attachment paths scoped to conversation and sender", () => {
  assert.equal(
    buildGroupAttachmentPath("group-1", "user-1", "request-2", "photo.png"),
    "group-messages/group-1/user-1/request-2-photo.png"
  );
});
