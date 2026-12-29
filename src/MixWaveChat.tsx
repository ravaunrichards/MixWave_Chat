import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import "./mixwave-chat.css";
import GroupChatPanel from "./GroupChatPanel";
import CallPanel from "./CallPanel";
import MessageMediaPreview from "./MessageMediaPreview";

type Profile = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; avatar_path?: string | null };
type Message = { id: string; sender_id: string; recipient_id: string; body: string; media_path: string | null; media_type: string | null; created_at: string; read_at: string | null };
type Conversation = { peer: Profile; lastMessage: Message; unread: number };
type CallRecord = { id: string; caller_id: string; callee_id: string; call_type: "audio" | "video"; status: "ringing" | "accepted" | "declined" | "ended" | "missed"; room_name: string };

type Props = {
  supabase: SupabaseClient;
  userId: string;
  displayName?: string;
  onClose?: () => void;
};

const displayName = (profile: Profile) => profile.display_name || profile.username || "TIKORA member";
const timeLabel = (value: string) => new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date(value));

export default function MixWaveChat({ supabase, userId, displayName: ownName, onClose }: Props) {
  const [view, setView] = useState<"DIRECT" | "GROUPS">("DIRECT");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedPeer, setSelectedPeer] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [activeCall, setActiveCall] = useState<CallRecord | null>(null);
  const [activeCallPeerName, setActiveCallPeerName] = useState("TIKORA member");
  const [callBusy, setCallBusy] = useState(false);
  const messageEnd = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const loadConversations = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("dm_messages")
      .select("id,sender_id,recipient_id,body,media_path,media_type,created_at,read_at")
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(150);
    if (queryError) throw queryError;
    const rows = (data ?? []) as Message[];
    const latestByPeer = new Map<string, { message: Message; unread: number }>();
    for (const message of rows) {
      const peerId = message.sender_id === userId ? message.recipient_id : message.sender_id;
      const current = latestByPeer.get(peerId);
      if (!current) latestByPeer.set(peerId, { message, unread: message.recipient_id === userId && !message.read_at ? 1 : 0 });
      else if (message.recipient_id === userId && !message.read_at) current.unread += 1;
    }
    const peerIds = [...latestByPeer.keys()];
    if (!peerIds.length) {
      setConversations([]);
      return;
    }
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id,username,display_name,avatar_url,avatar_path")
      .in("id", peerIds);
    if (profileError) throw profileError;
    const profileMap = new Map((profiles ?? []).map((profile: Profile) => [profile.id, profile]));
    const next = peerIds
      .map(id => {
        const profile = profileMap.get(id);
        const last = latestByPeer.get(id);
        return profile && last ? { peer: profile, lastMessage: last.message, unread: last.unread } : null;
      })
      .filter((item): item is Conversation => Boolean(item))
      .sort((left, right) => right.lastMessage.created_at.localeCompare(left.lastMessage.created_at));
    setConversations(next);
    setSelectedPeer(current => current ?? next[0]?.peer ?? null);
  }, [supabase, userId]);

  const refreshActiveCall = useCallback(async () => {
    const { data, error: callError } = await supabase
      .from("tikora_calls")
      .select("id,caller_id,callee_id,call_type,status,room_name")
      .or(`caller_id.eq.${userId},callee_id.eq.${userId}`)
      .in("status", ["ringing", "accepted"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (callError) throw callError;
    const next = data as CallRecord | null;
    setActiveCall(next);
    if (next) {
      const peerId = next.caller_id === userId ? next.callee_id : next.caller_id;
      if (selectedPeer?.id === peerId) setActiveCallPeerName(displayName(selectedPeer));
      else {
        const { data: profile } = await supabase.from("profiles").select("display_name,username").eq("id", peerId).maybeSingle();
        setActiveCallPeerName(profile?.display_name || profile?.username || "TIKORA member");
      }
    }
  }, [supabase, userId, selectedPeer]);

  const startCall = async (callType: "audio" | "video") => {
    if (!selectedPeer || callBusy || activeCall) return;
    setCallBusy(true);
    setError("");
    try {
      const { data: callId, error: startError } = await supabase.rpc("start_tikora_call", {
        p_callee_id: selectedPeer.id,
        p_call_type: callType
      });
      if (startError) throw startError;
      const { data, error: fetchError } = await supabase
        .from("tikora_calls")
        .select("id,caller_id,callee_id,call_type,status,room_name")
        .eq("id", callId)
        .single();
      if (fetchError) throw fetchError;
      setActiveCall(data as CallRecord);
      setActiveCallPeerName(displayName(selectedPeer));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not start the call.");
    } finally {
      setCallBusy(false);
    }
  };

  const closeCall = async () => {
    if (activeCall) {
      if (activeCall.status === "ringing" && activeCall.callee_id === userId) {
        await supabase.rpc("respond_tikora_call", { p_call_id: activeCall.id, p_action: "decline" });
      } else if (activeCall.status === "ringing" || activeCall.status === "accepted") {
        await supabase.rpc("end_tikora_call", { p_call_id: activeCall.id });
      }
    }
    setActiveCall(null);
    await refreshActiveCall().catch(() => undefined);
  };

  const loadMessages = useCallback(async (peerId: string) => {
    const filter = `and(sender_id.eq.${userId},recipient_id.eq.${peerId}),and(sender_id.eq.${peerId},recipient_id.eq.${userId})`;
    const { data, error: queryError } = await supabase
      .from("dm_messages")
      .select("id,sender_id,recipient_id,body,media_path,media_type,created_at,read_at")
      .or(filter)
      .order("created_at", { ascending: true })
      .limit(300);
    if (queryError) throw queryError;
    setMessages((data ?? []) as Message[]);
    const { error: readError } = await supabase
      .from("dm_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("sender_id", peerId)
      .eq("recipient_id", userId)
      .is("read_at", null);
    if (readError) throw readError;
    await loadConversations();
  }, [supabase, userId, loadConversations]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadConversations()
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load conversations."); })
      .finally(() => { if (active) setLoading(false); });
    const channel = supabase
      .channel(`mixwave-chat-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_messages" }, payload => {
        const row = payload.new as Partial<Message>;
        if (row.sender_id === userId || row.recipient_id === userId) {
          void loadConversations().catch(() => undefined);
          if (selectedPeer) void loadMessages(selectedPeer.id).catch(() => undefined);
        }
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, loadConversations, loadMessages, selectedPeer]);

  useEffect(() => {
    void refreshActiveCall().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not check active calls."));
    const channel = supabase
      .channel(`mixwave-call-inbox-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tikora_calls" }, () => {
        void refreshActiveCall().catch(() => undefined);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [supabase, userId, refreshActiveCall]);

  useEffect(() => {
    if (!selectedPeer) {
      setMessages([]);
      return;
    }
    void loadMessages(selectedPeer.id).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load messages."));
  }, [selectedPeer?.id, loadMessages]);

  useEffect(() => {
    messageEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const searchPeople = async () => {
    const term = search.trim().replace(/[,%()]/g, " ");
    if (term.length < 2) {
      setSearchResults([]);
      return;
    }
    const { data, error: queryError } = await supabase
      .from("profiles")
      .select("id,username,display_name,avatar_url,avatar_path")
      .neq("id", userId)
      .ilike("username", `%${term}%`)
      .limit(20);
    if (queryError) {
      setError(queryError.message);
      return;
    }
    setSearchResults((data ?? []) as Profile[]);
  };

  const send = async () => {
    const body = draft.trim();
    const file = selectedFile;
    if (!selectedPeer || (!body && !file) || body.length > 2000 || sending) return;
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
        uploadedPath = `messages/${userId}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await supabase.storage.from("tikora-media").upload(uploadedPath, file, {
          contentType: file.type,
          upsert: false
        });
        if (uploadError) throw uploadError;
      }
      const { error: sendError } = await supabase.from("dm_messages").insert({
        sender_id: userId,
        recipient_id: selectedPeer.id,
        body,
        media_path: uploadedPath,
        media_type: file?.type ?? null
      });
      if (sendError) throw sendError;
      setDraft("");
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await loadMessages(selectedPeer.id);
    } catch (reason) {
      if (uploadedPath) await supabase.storage.from("tikora-media").remove([uploadedPath]);
      setError(reason instanceof Error ? reason.message : "Message could not be sent.");
    } finally {
      setSending(false);
    }
  };

  const title = useMemo(() => selectedPeer ? displayName(selectedPeer) : "Start a conversation", [selectedPeer]);

  return (
    <section className="mw-chat">
      {activeCall && <CallPanel supabase={supabase} userId={userId} peerName={activeCallPeerName} call={activeCall} onClose={() => void closeCall()} />}
      <header className="mw-chat-header">
        <div><span className="mw-chat-brand">MIXWAVE / CHAT</span><h2>Messages</h2><p>Signed in as {ownName || "your TIKORA account"}</p></div>
        {onClose && <button className="mw-chat-close" onClick={onClose} aria-label="Close chat">×</button>}
      </header>
      <nav className="mw-chat-mode"><button className={view === "DIRECT" ? "mw-chat-mode-active" : ""} onClick={() => setView("DIRECT")}>DIRECT MESSAGES</button><button className={view === "GROUPS" ? "mw-chat-mode-active" : ""} onClick={() => setView("GROUPS")}>GROUPS</button></nav>
      {view === "DIRECT" ? <div className="mw-chat-layout">
        <aside className="mw-chat-sidebar">
          <form className="mw-chat-search" onSubmit={event => { event.preventDefault(); void searchPeople(); }}>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Find a TIKORA username" aria-label="Search users" />
            <button type="submit">SEARCH</button>
          </form>
          {searchResults.length > 0 && <div className="mw-chat-results">{searchResults.map(profile => <button key={profile.id} onClick={() => { setSelectedPeer(profile); setSearchResults([]); setSearch(""); }}>{displayName(profile)} <small>@{profile.username || "member"}</small></button>)}</div>}
          <div className="mw-chat-list-label">CONVERSATIONS</div>
          {loading && <p className="mw-chat-empty">Loading conversations…</p>}
          {!loading && conversations.length === 0 && searchResults.length === 0 && <p className="mw-chat-empty">No messages yet. Search for a username to start a conversation.</p>}
          {conversations.map(conversation => <button key={conversation.peer.id} className={selectedPeer?.id === conversation.peer.id ? "mw-chat-person mw-chat-selected" : "mw-chat-person"} onClick={() => setSelectedPeer(conversation.peer)}>
            <span className="mw-chat-avatar">{(displayName(conversation.peer).trim()[0] || "T").toUpperCase()}</span>
            <span className="mw-chat-person-copy"><strong>{displayName(conversation.peer)}</strong><small>{conversation.lastMessage.body || "Attachment"}</small></span>
            {conversation.unread > 0 && <i>{conversation.unread}</i>}
          </button>)}
        </aside>
        <main className="mw-chat-thread">
          <div className="mw-chat-thread-title"><div className="mw-chat-thread-identity"><strong>{title}</strong>{selectedPeer?.username && <small>@{selectedPeer.username}</small>}</div><div className="mw-chat-call-actions"><button type="button" disabled={!selectedPeer || callBusy || Boolean(activeCall)} onClick={() => void startCall("audio")}>{callBusy ? "…" : "VOICE"}</button><button type="button" disabled={!selectedPeer || callBusy || Boolean(activeCall)} onClick={() => void startCall("video")}>VIDEO</button></div></div>
          <div className="mw-chat-messages">
            {messages.map(message => <article key={message.id} className={message.sender_id === userId ? "mw-chat-message mw-chat-own" : "mw-chat-message"}>
              {message.body && <p>{message.body}</p>}{message.media_path && <MessageMediaPreview supabase={supabase} path={message.media_path} />}<time>{timeLabel(message.created_at)}{message.sender_id === userId && message.read_at ? " · READ" : ""}</time>
            </article>)}
            {messages.length === 0 && <p className="mw-chat-empty">Messages are private to the conversation participants.</p>}
            <div ref={messageEnd} />
          </div>
          {error && <p className="mw-chat-error" role="alert">{error}</p>}
          <form className="mw-chat-compose" onSubmit={event => { event.preventDefault(); void send(); }}>
            <input ref={fileInput} className="mw-group-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/m4a,audio/aac,audio/x-aac,audio/wav,audio/x-wav,audio/wave,audio/ogg,audio/webm" onChange={event => setSelectedFile(event.target.files?.[0] ?? null)} disabled={!selectedPeer || sending} />
            <button type="button" className="mw-group-attach-button" onClick={() => fileInput.current?.click()} disabled={!selectedPeer || sending}>ATTACH</button>
            <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={2000} placeholder={selectedPeer ? "Write a message…" : "Search for someone to message"} disabled={!selectedPeer || sending} />
            {selectedFile && <span className="mw-group-file-name" title={selectedFile.name}>{selectedFile.name}<button type="button" onClick={() => { setSelectedFile(null); if (fileInput.current) fileInput.current.value = ""; }} aria-label="Remove attachment">×</button></span>}
            <button type="submit" disabled={!selectedPeer || (!draft.trim() && !selectedFile) || sending}>{sending ? "SENDING…" : selectedFile ? "SEND FILE" : "SEND"}</button>
          </form>
        </main>
      </div> : <GroupChatPanel supabase={supabase} userId={userId} />}
    </section>
  );
}
