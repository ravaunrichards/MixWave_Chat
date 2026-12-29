import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import GroupCallCenter from "./GroupCallCenter";

type Group = { id: string; title: string; created_by: string; created_at: string; updated_at: string };
type GroupMessage = { id: string; conversation_id: string; sender_id: string; body: string; media_path: string | null; created_at: string };
type Person = { id: string; username: string | null; display_name: string | null };
const personName = (person: Person) => person.display_name || person.username || "TIKORA member";

export default function GroupChatPanel({ supabase, userId }: { supabase: SupabaseClient; userId: string }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Person[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const messageEnd = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const loadGroups = useCallback(async () => {
    const { data: memberships, error: membershipError } = await supabase
      .from("dm_group_conversation_members")
      .select("conversation_id")
      .eq("user_id", userId)
      .is("left_at", null);
    if (membershipError) throw membershipError;
    const ids = (memberships ?? []).map((row: { conversation_id: string }) => row.conversation_id);
    if (!ids.length) {
      setGroups([]);
      setSelectedGroup(null);
      return;
    }
    const { data, error: groupError } = await supabase
      .from("dm_group_conversations")
      .select("id,title,created_by,created_at,updated_at")
      .in("id", ids)
      .order("updated_at", { ascending: false });
    if (groupError) throw groupError;
    const next = (data ?? []) as Group[];
    setGroups(next);
    setSelectedGroup(current => current ?? next[0] ?? null);
  }, [supabase, userId]);

  const loadMessages = useCallback(async (groupId: string) => {
    const { data, error: queryError } = await supabase
      .from("dm_group_messages")
      .select("id,conversation_id,sender_id,body,media_path,created_at")
      .eq("conversation_id", groupId)
      .order("created_at", { ascending: true })
      .limit(300);
    if (queryError) throw queryError;
    setMessages((data ?? []) as GroupMessage[]);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadGroups()
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load groups."); })
      .finally(() => { if (active) setLoading(false); });
    const channel = supabase
      .channel(`mixwave-group-chat-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_group_messages" }, payload => {
        const row = payload.new as Partial<GroupMessage>;
        if (row.conversation_id && row.conversation_id === selectedGroup?.id) {
          void loadMessages(row.conversation_id).catch(() => undefined);
        }
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, loadGroups, loadMessages, selectedGroup?.id]);

  useEffect(() => {
    if (!selectedGroup) { setMessages([]); return; }
    void loadMessages(selectedGroup.id).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load group messages."));
  }, [selectedGroup?.id, loadMessages]);

  useEffect(() => { messageEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  const searchPeople = async () => {
    const term = search.trim().replace(/[,%()]/g, " ");
    if (term.length < 2) { setSearchResults([]); return; }
    const { data, error: queryError } = await supabase
      .from("profiles")
      .select("id,username,display_name")
      .neq("id", userId)
      .ilike("username", `%${term}%`)
      .limit(20);
    if (queryError) { setError(queryError.message); return; }
    setSearchResults((data ?? []) as Person[]);
  };

  const toggleMember = (id: string) => setMemberIds(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);

  const createGroup = async () => {
    const title = groupTitle.trim();
    if (!title || !memberIds.length || creating) return;
    setCreating(true);
    setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("create_tikora_group_conversation", {
        p_title: title,
        p_member_ids: memberIds
      });
      if (rpcError) throw rpcError;
      await loadGroups();
      const { data: created, error: fetchError } = await supabase
        .from("dm_group_conversations")
        .select("id,title,created_by,created_at,updated_at")
        .eq("id", data)
        .single();
      if (fetchError) throw fetchError;
      setSelectedGroup(created as Group);
      setGroupTitle("");
      setMemberIds([]);
      setSearch("");
      setSearchResults([]);
      setShowCreate(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Group could not be created.");
    } finally {
      setCreating(false);
    }
  };

  const send = async () => {
    const body = draft.trim();
    const file = selectedFile;
    if (!selectedGroup || (!body && !file) || body.length > 10000 || sending) return;
    setSending(true);
    setError("");
    let uploadedPath: string | null = null;
    try {
      if (file) {
        const allowedTypes = new Set([
          "image/jpeg", "image/png", "image/webp", "image/gif",
          "video/mp4", "video/webm",
          "audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a",
          "audio/aac", "audio/x-aac", "audio/wav", "audio/x-wav", "audio/wave",
          "audio/ogg", "audio/webm"
        ]);
        if (!allowedTypes.has(file.type)) throw new Error("This file type is not supported. Attach an image, video or audio file.");
        if (file.size > 25 * 1024 * 1024) throw new Error("Attachments must be 25 MB or smaller.");
        const safeName = file.name.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "_").slice(-100) || "attachment";
        uploadedPath = `group-messages/${selectedGroup.id}/${userId}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await supabase.storage.from("tikora-media").upload(uploadedPath, file, {
          contentType: file.type,
          upsert: false
        });
        if (uploadError) throw uploadError;
      }
      const { error: sendError } = await supabase.from("dm_group_messages").insert({
        conversation_id: selectedGroup.id,
        sender_id: userId,
        body,
        media_path: uploadedPath
      });
      if (sendError) throw sendError;
      setDraft("");
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await loadMessages(selectedGroup.id);
    } catch (reason) {
      if (uploadedPath) await supabase.storage.from("tikora-media").remove([uploadedPath]);
      setError(reason instanceof Error ? reason.message : "Group message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mw-group-chat-layout">
      <aside className="mw-group-sidebar">
        <button className="mw-group-create-toggle" onClick={() => setShowCreate(current => !current)}>{showCreate ? "CLOSE GROUP FORM" : "+ NEW GROUP"}</button>
        {showCreate && <section className="mw-group-create">
          <input value={groupTitle} onChange={event => setGroupTitle(event.target.value)} maxLength={80} placeholder="Group name" aria-label="Group name" />
          <form onSubmit={event => { event.preventDefault(); void searchPeople(); }}>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Find members by username" aria-label="Search group members" />
            <button type="submit">FIND</button>
          </form>
          {searchResults.map(person => <button className="mw-group-search-result" key={person.id} onClick={() => toggleMember(person.id)}>{memberIds.includes(person.id) ? "✓ " : "+ "}{personName(person)} <small>@{person.username || "member"}</small></button>)}
          {memberIds.length > 0 && <p className="mw-group-selected-count">{memberIds.length} member{memberIds.length === 1 ? "" : "s"} selected</p>}
          <button className="mw-group-create-submit" disabled={!groupTitle.trim() || !memberIds.length || creating} onClick={() => void createGroup()}>{creating ? "CREATING…" : "CREATE GROUP"}</button>
        </section>}
        <div className="mw-chat-list-label">YOUR GROUPS</div>
        {loading && <p className="mw-chat-empty">Loading groups…</p>}
        {!loading && groups.length === 0 && <p className="mw-chat-empty">No groups yet. Create a group and invite TIKORA members.</p>}
        {groups.map(group => <button key={group.id} className={selectedGroup?.id === group.id ? "mw-chat-person mw-chat-selected" : "mw-chat-person"} onClick={() => setSelectedGroup(group)}>
          <span className="mw-chat-avatar">#</span><span className="mw-chat-person-copy"><strong>{group.title}</strong><small>Group conversation</small></span>
        </button>)}
      </aside>
      <main className="mw-chat-thread">
        <GroupCallCenter supabase={supabase} userId={userId} groupId={selectedGroup?.id ?? null} groupTitle={selectedGroup?.title ?? "Group call"} />
        <div className="mw-chat-thread-title"><strong>{selectedGroup?.title || "Select or create a group"}</strong><small>GROUP CHAT</small></div>
        <div className="mw-chat-messages">
          {messages.map(message => <article key={message.id} className={message.sender_id === userId ? "mw-chat-message mw-chat-own" : "mw-chat-message"}>
            {message.body && <p>{message.body}</p>}{message.media_path && <GroupMediaPreview supabase={supabase} path={message.media_path} />}<time>{new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date(message.created_at))}{message.sender_id === userId ? " · YOU" : ""}</time>
          </article>)}
          {messages.length === 0 && <p className="mw-chat-empty">Group messages are visible only to active group members.</p>}
          <div ref={messageEnd} />
        </div>
        {error && <p className="mw-chat-error" role="alert">{error}</p>}
        <form className="mw-chat-compose" onSubmit={event => { event.preventDefault(); void send(); }}>
          <input ref={fileInput} className="mw-group-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/m4a,audio/aac,audio/x-aac,audio/wav,audio/x-wav,audio/wave,audio/ogg,audio/webm" onChange={event => setSelectedFile(event.target.files?.[0] ?? null)} disabled={!selectedGroup || sending} />
          <button type="button" className="mw-group-attach-button" onClick={() => fileInput.current?.click()} disabled={!selectedGroup || sending}>ATTACH</button>
          <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={10000} placeholder={selectedGroup ? "Write to the group…" : "Select a group to message"} disabled={!selectedGroup || sending} />
          {selectedFile && <span className="mw-group-file-name" title={selectedFile.name}>{selectedFile.name}<button type="button" onClick={() => { setSelectedFile(null); if (fileInput.current) fileInput.current.value = ""; }} aria-label="Remove attachment">×</button></span>}
          <button type="submit" disabled={!selectedGroup || (!draft.trim() && !selectedFile) || sending}>{sending ? "SENDING…" : selectedFile ? "SEND FILE" : "SEND"}</button>
        </form>
      </main>
    </div>
  );
}


function GroupMediaPreview({ supabase, path }: { supabase: SupabaseClient; path: string }) {
  const [media, setMedia] = useState<{ url: string; type: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.all([
      supabase.storage.from("tikora-media").createSignedUrl(path, 3600),
      supabase.storage.from("tikora-media").info(path)
    ]).then(([signed, info]) => {
      if (signed.error) throw signed.error;
      const metadata = info.data?.metadata as Record<string, unknown> | undefined;
      const type = String(metadata?.mimetype ?? metadata?.contentType ?? "");
      if (active && signed.data?.signedUrl) setMedia({ url: signed.data.signedUrl, type });
      else if (active) setFailed(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [supabase, path]);
  if (failed) return <p className="mw-group-media-unavailable">Attachment unavailable or access has expired.</p>;
  if (!media) return <p className="mw-group-media-loading">Loading private attachment…</p>;
  if (media.type.startsWith("image/")) return <a className="mw-group-media-link" href={media.url} target="_blank" rel="noreferrer"><img className="mw-group-media-image" src={media.url} alt="Group chat attachment" loading="lazy" /></a>;
  if (media.type.startsWith("video/")) return <video className="mw-group-media-video" src={media.url} controls playsInline preload="metadata" />;
  if (media.type.startsWith("audio/")) return <audio className="mw-group-media-audio" src={media.url} controls preload="metadata" />;
  return <a className="mw-group-media-download" href={media.url} target="_blank" rel="noreferrer">OPEN ATTACHMENT</a>;
}
