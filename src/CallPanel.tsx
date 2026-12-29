import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Room, RoomEvent, type RemoteTrack, type RemoteTrackPublication, type RemoteParticipant } from "livekit-client";
import "./call-panel.css";

type Call = {
  id: string;
  caller_id: string;
  callee_id: string;
  call_type: "audio" | "video";
  status: "ringing" | "accepted" | "declined" | "ended" | "missed";
  room_name: string;
};

type Props = {
  supabase: SupabaseClient;
  userId: string;
  peerName: string;
  call: Call;
  onClose: () => void;
};

export default function CallPanel({ supabase, userId, peerName, call, onClose }: Props) {
  const [status, setStatus] = useState(call.status);
  const [connecting, setConnecting] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [peerConnected, setPeerConnected] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(call.call_type !== "video");
  const [error, setError] = useState("");
  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteMediaRef = useRef<HTMLDivElement>(null);

  useEffect(() => setStatus(call.status), [call.status]);

  // Audible ringback for the caller and ringtone for the recipient while the
  // call is unanswered. Background delivery is handled by Web Push/native push.
  useEffect(() => {
    if (status !== "ringing" || typeof window === "undefined" || !("AudioContext" in window)) return;
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 440;
    gain.gain.value = 0;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    let phase = 0;
    const interval = window.setInterval(() => {
      phase = (phase + 1) % 8;
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(phase === 0 || phase === 1 || phase === 4 ? 0.12 : 0, now);
    }, 250);
    void context.resume().catch(() => undefined);
    return () => {
      window.clearInterval(interval);
      gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
      oscillator.stop();
      void context.close();
    };
  }, [status]);

  useEffect(() => {
    const channel = supabase
      .channel(`mixwave-call-${call.id}`)
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "tikora_calls",
        filter: `id=eq.${call.id}`
      }, payload => {
        const next = payload.new as Call;
        setStatus(next.status);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [supabase, call.id]);

  useEffect(() => {
    const isCaller = call.caller_id === userId;
    const mayJoin = status === "accepted" || (status === "ringing" && isCaller);
    if (!mayJoin || roomRef.current) return;

    let cancelled = false;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    setConnecting(true);
    setError("");

    const attachRemote = (track: RemoteTrack) => {
      const element = track.attach();
      element.classList.add("mw-call-remote-track");
      remoteMediaRef.current?.appendChild(element);
    };
    const detachRemote = (track: RemoteTrack) => {
      track.detach().forEach(element => element.remove());
    };

    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _publication: RemoteTrackPublication, _participant: RemoteParticipant) => attachRemote(track));
    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => detachRemote(track));
    room.on(RoomEvent.ParticipantConnected, () => setPeerConnected(true));
    room.on(RoomEvent.ParticipantDisconnected, () => setPeerConnected(room.remoteParticipants.size > 0));
    room.on(RoomEvent.Disconnected, () => {
      setMediaReady(false);
      setPeerConnected(false);
      setConnecting(false);
    });

    void (async () => {
      try {
        const { data, error: tokenError } = await supabase.functions.invoke("livekit-token", {
          body: { callId: call.id, canPublish: true }
        });
        if (tokenError) throw tokenError;
        if (!data?.url || !data?.token) throw new Error(data?.error || "The secure call connection could not be created.");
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
        setMediaReady(true);
        setPeerConnected(room.remoteParticipants.size > 0);
      } catch (reason) {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Could not connect the call. Check microphone and camera permissions.");
          roomRef.current = null;
          setMediaReady(false);
          setPeerConnected(false);
          await room.disconnect().catch(() => undefined);
        }
      } finally {
        if (!cancelled) setConnecting(false);
      }
    })();

    return () => {
      cancelled = true;
      roomRef.current = null;
      void room.disconnect();
    };
  }, [supabase, userId, call.id, call.caller_id, call.call_type, status]);

  const accept = async () => {
    setError("");
    const { error: actionError } = await supabase.rpc("respond_tikora_call", {
      p_call_id: call.id,
      p_action: "accept"
    });
    if (actionError) setError(actionError.message);
    else setStatus("accepted");
  };

  const decline = async () => {
    setError("");
    const { error: actionError } = await supabase.rpc("respond_tikora_call", {
      p_call_id: call.id,
      p_action: "decline"
    });
    if (actionError) setError(actionError.message);
    else setStatus("declined");
  };

  const end = async () => {
    setError("");
    const { error: actionError } = await supabase.rpc("end_tikora_call", { p_call_id: call.id });
    if (actionError) setError(actionError.message);
    else setStatus("ended");
    await roomRef.current?.disconnect();
    roomRef.current = null;
  };

  const toggleMute = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !muted;
    await room.localParticipant.setMicrophoneEnabled(!next);
    setMuted(next);
  };

  const toggleCamera = async () => {
    const room = roomRef.current;
    if (!room || call.call_type !== "video") return;
    const next = !cameraOff;
    await room.localParticipant.setCameraEnabled(!next);
    setCameraOff(next);
  };

  const incoming = call.callee_id === userId && status === "ringing";
  const terminal = ["declined", "ended", "missed"].includes(status);

  return (
    <div className="mw-call-overlay" role="dialog" aria-modal="true" aria-label={call.call_type === "video" ? "Video call" : "Audio call"}>
      <section className="mw-call-window">
        <header className="mw-call-top"><div><span>MIXWAVE / SECURE CALL</span><h2>{call.call_type === "video" ? "Video call" : "Voice call"}</h2><p>{peerName}</p></div><button onClick={onClose} aria-label="Close call window">×</button></header>
        {incoming ? (
          <div className="mw-call-incoming"><div className="mw-call-avatar">{peerName.trim().slice(0, 1).toUpperCase() || "M"}</div><h3>Incoming {call.call_type} call</h3><p>{peerName} is calling you.</p><div className="mw-call-actions"><button className="mw-call-accept" onClick={() => void accept()}>ACCEPT</button><button className="mw-call-end" onClick={() => void decline()}>DECLINE</button></div></div>
        ) : terminal ? (
          <div className="mw-call-incoming"><h3>{status === "declined" ? "Call declined" : status === "missed" ? "Missed call" : "Call ended"}</h3><p>This call is no longer active.</p><button className="mw-call-accept" onClick={onClose}>CLOSE</button></div>
        ) : (
          <>
            <div className="mw-call-stage">
              {call.call_type === "video" && <video ref={localVideoRef} className="mw-call-local-video" autoPlay muted playsInline />}
              <div className="mw-call-remote" ref={remoteMediaRef} />
              {!peerConnected && <div className="mw-call-connecting"><span className="mw-call-pulse" />{connecting ? "SECURING CONNECTION…" : status === "ringing" && call.caller_id === userId ? "RINGING — WAITING FOR ANSWER…" : "WAITING FOR THE OTHER PERSON…"}</div>}
              {peerConnected && <div className="mw-call-connected">CONNECTED · ENCRYPTED TRANSPORT</div>}
            </div>
            {error && <p className="mw-call-error" role="alert">{error}</p>}
            <div className="mw-call-actions">
              <button className={muted ? "mw-call-control active" : "mw-call-control"} onClick={() => void toggleMute()} disabled={!mediaReady}>{muted ? "UNMUTE" : "MUTE MIC"}</button>
              {call.call_type === "video" && <button className={cameraOff ? "mw-call-control active" : "mw-call-control"} onClick={() => void toggleCamera()} disabled={!mediaReady}>{cameraOff ? "CAMERA ON" : "CAMERA OFF"}</button>}
              <button className="mw-call-end" onClick={() => void end()}>END CALL</button>
            </div>
          </>
        )}
        {error && <p className="mw-call-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
