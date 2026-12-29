import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export default function MessageMediaPreview({ supabase, path }: { supabase: SupabaseClient; path: string }) {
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
  if (media.type.startsWith("image/")) return <a className="mw-group-media-link" href={media.url} target="_blank" rel="noreferrer"><img className="mw-group-media-image" src={media.url} alt="Private message attachment" loading="lazy" /></a>;
  if (media.type.startsWith("video/")) return <video className="mw-group-media-video" src={media.url} controls playsInline preload="metadata" />;
  if (media.type.startsWith("audio/")) return <audio className="mw-group-media-audio" src={media.url} controls preload="metadata" />;
  return <a className="mw-group-media-download" href={media.url} target="_blank" rel="noreferrer">OPEN ATTACHMENT</a>;
}
