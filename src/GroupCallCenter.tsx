import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Room, RoomEvent, type RemoteTrack } from "livekit-client";
import "./group-call.css";

type GroupCall = {
  id: string;
  host_id: string;
  status: "ringing" | "active" | "ended";
  room_name: string;
  call_type: "audio" | "video";
  title: string | null;
};
type GroupMember = { id: string; username: string | null; display_name: string | null };
type CallParticipant = { user_id: string; participant_role: "host" | "participant"; status: "invited" | "accepted" | "declined" | "left" };
type ParticipantProfile = { id: string; username: string | null; display_name: string | null };

const nameOf = (person: { display_name?: string | null; username?: string | null }) =>
  person.display_name || person.username || "TIKORA member";

export default function GroupCallCenter({
  supabase, userId, groupId, groupTitle
}: {
  supabase: SupabaseClient;
  userId: string;
  groupId: string | null;
  groupTitle: string;
}) {
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [callId, setCallId] = useState<string | null>(null);
  const [callOpen, setCallOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadMembers = useCallback(async () => {
    if (!groupId) { setMembers([]); setSelectedIds([]); return; }
    const { data: memberships, error: membershipError } = await supabase
      .from("dm_group_conversation_members")
      .select("user_id")
      .eq("conversation_id", groupId)
      .is("left_at", null);
    if (membershipError) throw membershipError;
    const ids = [...new Set((memberships ?? []).map((row: { user_id: string }) => row.user_id).filter(id => id !== userId))];
    if (!ids.length) { setMembers([]); setSelectedIds([]); return; }
    const { data, error: profileError } = await supabase.from("profiles")
      .select("id,username,display_name").in("id", ids);
    if (profileError) throw profileError;
    const next = (data ?? []) as GroupMember[];
    setMembers(next);
    setSelectedIds(current => current.length ? current.filter(id => next.some(person => person.id === id)).slice(0, 7) : next.slice(0, 7).map(person => person.id));
  }, [supabase, userId, groupId]);

  const refreshInbox = useCallback(async () => {
    const { data: participation, error: participationError } = await supabase
      .from("tikora_group_call_participants")
      .select("call_id,status,created_at")
      .eq("user_id", userId)
      .in("status", ["invited", "accepted"])
      .order("created_at", { ascending: false })
      .limit(10);
    if (participationError) throw participationError;
    const ids = [...new Set((participation ?? []).map((row: { call_id: string }) => row.call_id))];
    if (!ids.length) { setCallId(null); return; }
    const { data, error: callsError } = await supabase.from("tikora_group_calls")
      .select("id,host_id,status,room_name,call_type,title")
      .in("id", ids).in("status", ["ringing", "active"]);
    if (callsError) throw callsError;
    const next = (data ?? [])[0] as GroupCall | undefined;
    setCallId(next?.id ?? null);
    if (next && participation?.some((row: { call_id: string; status: string }) => row.call_id === next.id && row.status === "invited")) setCallOpen(true);
  }, [supabase, userId]);

  useEffect(() => {
    void loadMembers().catch(reason => setError(reason instanceof Error ? reason.message : "Could not load group members."));
  }, [loadMembers]);

  useEffect(() => {
    let active = true;
    const refresh = () => { void refreshInbox().catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Could not refresh group calls."); }); };
    refresh();
    const channel = supabase.channel(`mixwave-group-call-inbox-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tikora_group_call_participants", filter: `user_id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "tikora_group_calls" }, refresh)
      .subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [supabase, userId, refreshInbox]);

  const toggleInvitee = (id: string) => setSelectedIds(current =>
    current.includes(id) ? current.filter(value => value !== id) : current.length >= 7 ? current : [...current, id]
  );

  const startCall = async (callType: "audio" | "video") => {
    if (!groupId || selectedIds.length < 1 || selectedIds.length > 7 || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("start_tikora_group_call", {
        p_invited_user_ids: selectedIds,
        p_call_type: callType,
        p_title: groupTitle
      });
      if (rpcError) throw rpcError;
      setCallId(String(data));
      setCallOpen(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not start the group call.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mw-group-call-center" aria-label="Group voice and video calls">
      <div className="mw-group-call-toolbar">
        <div><strong>GROUP CALL</strong><small>Invite up to 7 members from this group</small></div>
        {callId && <button type="button" onClick={() => setCallOpen(true)}>OPEN ACTIVE CALL</button>}
      </div>
      {groupId && members.length > 0 && <>
        <div className="mw-group-call-invitees">
          {members.map(person => <label key={person.id}>
            <input type="checkbox" checked={selectedIds.includes(person.id)} onChange={() => toggleInvitee(person.id)} />
            <span>{nameOf(person)}</span>
          </label>)}
        </div>
        <div className="mw-group-call-actions">
          <button type="button" disabled={busy || selectedIds.length === 0} onClick={() => void startCall("audio")}>{busy ? "STARTING…" : "START VOICE"}</button>
          <button type="button" disabled={busy || selectedIds.length === 0} onClick={() => void startCall("video")}>START VIDEO</button>
          <small>{selectedIds.length}/7 invited</small>
        </div>
      </>}
      {error && <p className="mw-group-call-error" role="alert">{error}</p>}
      {callOpen && callId && <GroupCallRoom supabase={supabase} userId={userId} callId={callId} onClose={() => { setCallOpen(false); void refreshInbox(); }} />}
    </section>
  );
}

function GroupCallRoom({ supabase, userId, callId, onClose }: {
  supabase: SupabaseClient; userId: string; callId: string; onClose: () => void;
}) {
  const [call, setCall] = useState<GroupCall | null>(null);
  const [membership, setMembership] = useState<CallParticipant | null>(null);
  const [participants, setParticipants] = useState<Array<{ id: string; name: string; role: string; status: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(true);
  const [error, setError] = useState("");
  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteMediaRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const [{ data: callData, error: callError }, { data: memberData, error: memberError }] = await Promise.all([
      supabase.from("tikora_group_calls").select("id,host_id,status,room_name,call_type,title").eq("id", callId).maybeSingle(),
      supabase.from("tikora_group_call_participants").select("user_id,participant_role,status").eq("call_id", callId).eq("user_id", userId).maybeSingle()
    ]);
    if (callError) throw callError;
    if (memberError) throw memberError;
    setCall(callData as GroupCall | null);
    setMembership(memberData as CallParticipant | null);
    const { data: rows, error: rowsError } = await supabase.from("tikora_group_call_participants")
      .select("user_id,participant_role,status").eq("call_id", callId);
    if (rowsError) throw rowsError;
    const ids = (rows ?? []).map((row: CallParticipant) => row.user_id);
    const { data: profiles, error: profilesError } = ids.length
      ? await supabase.from("profiles").select("id,username,display_name").in("id", ids)
      : { data: [], error: null };
    if (profilesError) throw profilesError;
    const byId = new Map((profiles ?? []).map((profile: ParticipantProfile) => [profile.id, profile]));
    setParticipants((rows ?? []).map((row: CallParticipant) => ({
      id: row.user_id, name: nameOf(byId.get(row.user_id) ?? {}), role: row.participant_role, status: row.status
    })));
  }, [supabase, callId, userId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void refresh().catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Could not load group call."); })
      .finally(() => { if (active) setLoading(false); });
    const channel = supabase.channel(`mixwave-group-call-${callId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tikora_group_calls", filter: `id=eq.${callId}` }, () => { void refresh().catch(() => undefined); })
      .on("postgres_changes", { event: "*", schema: "public", table: "tikora_group_call_participants", filter: `call_id=eq.${callId}` }, () => { void refresh().catch(() => undefined); })
      .subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [supabase, callId, refresh]);

  const canJoin = Boolean(call && membership && membership.status === "accepted" &&
    (membership.participant_role === "host" ? ["ringing", "active"].includes(call.status) : call.status === "active"));

  useEffect(() => {
    if (!canJoin || roomRef.current || !call) return;
    let cancelled = false;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    setConnecting(true);
    setError("");
    const attachRemote = (track: RemoteTrack) => {
      const element = track.attach();
      element.classList.add("mw-group-call-remote-track");
      remoteMediaRef.current?.appendChild(element);
    };
    room.on(RoomEvent.TrackSubscribed, (track) => attachRemote(track));
    room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach(element => element.remove()));
    room.on(RoomEvent.Disconnected, () => { setConnected(false); setConnecting(false); });
    void (async () => {
      try {
        const { data, error: tokenError } = await supabase.functions.invoke("livekit-token", {
          body: { groupCallId: call.id, canPublish: true }
        });
        if (tokenError) throw tokenError;
        if (!data?.url || !data?.token) throw new Error(data?.error || "Secure group call access could not be created.");
        if (cancelled) return;
        await room.connect(data.url, data.token);
        if (cancelled) { await room.disconnect(); return; }
        await room.localParticipant.setMicrophoneEnabled(true);
        if (call.call_type === "video") {
          await room.localParticipant.setCameraEnabled(true);
          const publication = [...room.localParticipant.videoTrackPublications.values()].find(item => item.track);
          if (publication?.track && localVideoRef.current) publication.track.attach(localVideoRef.current);
          setCameraOff(false);
        }
        setConnected(true);
      } catch (reason) {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Could not connect to the group call. Check device permissions.");
          roomRef.current = null;
          await room.disconnect().catch(() => undefined);
        }
      } finally {
        if (!cancelled) setConnecting(false);
      }
    })();
    return () => { cancelled = true; roomRef.current = null; void room.disconnect(); };
  }, [supabase, callId, canJoin, call?.call_type]);

  const respond = async (action: "accept" | "decline" | "leave") => {
    setError("");
    const { error: actionError } = await supabase.rpc("respond_tikora_group_call", {
      p_call_id: callId, p_action: action
    });
    if (actionError) setError(actionError.message);
    else if (action !== "accept") { await roomRef.current?.disconnect(); roomRef.current = null; onClose(); }
    else await refresh();
  };
  const endCall = async () => {
    setError("");
    const { error: actionError } = await supabase.rpc("end_tikora_group_call", { p_call_id: callId });
    if (actionError) setError(actionError.message);
    else { await roomRef.current?.disconnect(); roomRef.current = null; onClose(); }
  };
  const toggleMute = async () => {
    if (!roomRef.current) return;
    const next = !muted;
    try { await roomRef.current.localParticipant.setMicrophoneEnabled(!next); setMuted(next); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Microphone control failed."); }
  };
  const toggleCamera = async () => {
    if (!roomRef.current || call?.call_type !== "video") return;
    const next = !cameraOff;
    try {
      await roomRef.current.localParticipant.setCameraEnabled(!next);
      setCameraOff(next);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Camera control failed."); }
  };

  const incoming = membership?.status === "invited";
  const host = membership?.participant_role === "host";
  const ended = call?.status === "ended";
  return (
    <div className="mw-group-call-backdrop" role="presentation">
      <section className="mw-group-call-window" role="dialog" aria-modal="true" aria-label="Group call">
        <header><div><span>MIXWAVE / GROUP CALL</span><h3>{call?.title || "Group call"}</h3><small>{call?.call_type === "video" ? "VIDEO" : "VOICE"} · {call?.status?.toUpperCase() || "LOADING"}</small></div><button type="button" onClick={() => { if (membership?.status === "invited") void respond("decline"); else if (membership?.participant_role === "host") void endCall(); else if (membership?.status === "accepted") void respond("leave"); else onClose(); }} aria-label="Close group call">×</button></header>
        {loading ? <p className="mw-group-call-state">Loading call…</p> : !call || !membership ? <p className="mw-group-call-error">This call is unavailable or you are not an invited participant.</p> : ended ? <div className="mw-group-call-state"><h3>Call ended</h3><button onClick={onClose}>CLOSE</button></div> : incoming ? <div className="mw-group-call-state"><h3>Incoming group {call.call_type} call</h3><p>{participants.filter(person => person.role === "host").map(person => person.name).join(", ") || "A group member"} invited you.</p><div className="mw-group-call-actions"><button onClick={() => void respond("accept")}>ACCEPT</button><button onClick={() => void respond("decline")}>DECLINE</button></div></div> : <>
          <div className="mw-group-call-stage">
            {call.call_type === "video" && <video ref={localVideoRef} autoPlay muted playsInline className="mw-group-call-local-video" />}
            <div ref={remoteMediaRef} className="mw-group-call-remote" />
            {!connected && <div className="mw-group-call-state">{connecting ? "CONNECTING SECURELY…" : "WAITING FOR PARTICIPANTS…"}</div>}
            {connected && <span className="mw-group-call-connected">CONNECTED</span>}
          </div>
          <div className="mw-group-call-participants">{participants.map(person => <span key={person.id}>{person.name} · {person.status.toUpperCase()}</span>)}</div>
          {error && <p className="mw-group-call-error" role="alert">{error}</p>}
          <div className="mw-group-call-actions">
            <button disabled={!connected} onClick={() => void toggleMute()}>{muted ? "UNMUTE" : "MUTE MIC"}</button>
            {call.call_type === "video" && <button disabled={!connected} onClick={() => void toggleCamera()}>{cameraOff ? "CAMERA ON" : "CAMERA OFF"}</button>}
            {host ? <button className="mw-group-call-danger" onClick={() => void endCall()}>END FOR EVERYONE</button> : <button className="mw-group-call-danger" onClick={() => void respond("leave")}>LEAVE CALL</button>}
          </div>
        </>}
        {error && <p className="mw-group-call-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
