import { useState } from 'preact/hooks'
import { siSpotify, siYoutubemusic, siApplemusic } from 'simple-icons'

// Embedded player. YouTube loads only when played (no third-party requests before that);
// Spotify shows its compact embed when a track id is set. Links cover the rest.
export default function Player({ media, title, artist }) {
  const sources = [media.youtube && 'youtube', media.spotify && 'spotify'].filter(Boolean)
  const [src, setSrc] = useState(sources[0])
  const [playing, setPlaying] = useState(false)
  const q = encodeURIComponent(media.search || `${artist} ${title}`)

  const links = [
    [siSpotify, media.spotify ? `https://open.spotify.com/track/${media.spotify}` : `https://open.spotify.com/search/${q}`],
    [siYoutubemusic, media.youtube ? `https://music.youtube.com/watch?v=${media.youtube}` : `https://music.youtube.com/search?q=${q}`],
    media.appleMusic && [siApplemusic, media.appleMusic],
  ].filter(Boolean)

  return (
    <div class="player">
      {sources.length > 1 && (
        <div class="seg seg--small" role="tablist">
          {sources.map((s) => (
            <button role="tab" aria-pressed={src === s} onClick={() => { setSrc(s); setPlaying(false) }}>
              {s === 'youtube' ? 'YouTube' : 'Spotify'}
            </button>
          ))}
        </div>
      )}

      {src === 'youtube' && (
        <div class="player__video">
          {playing ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${media.youtube}?autoplay=1&rel=0`}
              title={`${title} — ${artist}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <button class="player__facade" onClick={() => setPlaying(true)} aria-label={`Play ${title}`}>
              <img src={`https://i.ytimg.com/vi/${media.youtube}/hqdefault.jpg`} alt="" loading="lazy" />
              <span class="player__play" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
              </span>
            </button>
          )}
        </div>
      )}

      {src === 'spotify' && (
        <iframe
          class="player__spotify"
          src={`https://open.spotify.com/embed/track/${media.spotify}?utm_source=generator`}
          title={`${title} on Spotify`}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
        />
      )}

      <div class="player__links">
        {links.map(([icon, href]) => (
          <a href={href} target="_blank" rel="noopener" title={`Listen on ${icon.title}`} aria-label={`Listen on ${icon.title}`} style={`--brand:#${icon.hex}`}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={icon.path} fill="currentColor" /></svg>
          </a>
        ))}
      </div>
    </div>
  )
}
