import { useEffect, useState } from 'react';
import type {
  PlaylistPlaybackOrder,
  SituationButtonConfig,
  SituationButtonMode,
} from '../storage/types';
import { getSpotifyUriType, normalizeSpotifyUri } from '../spotify/uri';
import { getPlaylistTracks, type PlaylistTrackInfo } from '../spotify/api';

interface SituationButtonEditorProps {
  button: SituationButtonConfig;
  onSave: (button: SituationButtonConfig) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const COLOR_PRESETS = [
  '#1db954',
  '#ff4d4f',
  '#3b82f6',
  '#f59e0b',
  '#a855f7',
  '#ec4899',
  '#14b8a6',
  '#6b7280',
];

export function SituationButtonEditor({
  button,
  onSave,
  onDelete,
  onClose,
}: SituationButtonEditorProps) {
  const [label, setLabel] = useState(button.label);
  const [group, setGroup] = useState(button.group ?? '');
  const [mode, setMode] = useState<SituationButtonMode>(button.mode);
  const [spotifyInput, setSpotifyInput] = useState(button.spotifyUri);
  const [startSeconds, setStartSeconds] = useState(
    Math.round(button.startPositionMs / 1000),
  );
  const [color, setColor] = useState(button.color);
  const [trackStartPositions, setTrackStartPositions] = useState<Record<string, number>>(
    button.trackStartPositions ?? {},
  );
  const [playlistPlaybackOrder, setPlaylistPlaybackOrder] = useState<PlaylistPlaybackOrder>(
    button.playlistPlaybackOrder ?? 'random',
  );
  const [playlistTracks, setPlaylistTracks] = useState<PlaylistTrackInfo[]>([]);
  const [tracksLoading, setTracksLoading] = useState(false);
  const [tracksError, setTracksError] = useState<string | null>(null);

  useEffect(() => {
    setLabel(button.label);
    setGroup(button.group ?? '');
    setMode(button.mode);
    setSpotifyInput(button.spotifyUri);
    setStartSeconds(Math.round(button.startPositionMs / 1000));
    setColor(button.color);
    setTrackStartPositions(button.trackStartPositions ?? {});
    setPlaylistPlaybackOrder(button.playlistPlaybackOrder ?? 'random');
  }, [button]);

  const normalizedUri = normalizeSpotifyUri(spotifyInput);
  const detectedType = normalizedUri ? getSpotifyUriType(normalizedUri) : 'unknown';
  const expectedType = mode === 'track' ? 'track' : 'playlist';
  const isUriInvalid = spotifyInput.trim().length > 0 && !normalizedUri;
  const isTypeMismatch =
    normalizedUri !== null && detectedType !== 'unknown' && detectedType !== expectedType;

  // Load the playlist's tracks so individual start positions can be
  // configured per song, instead of a single value for the whole
  // playlist.
  useEffect(() => {
    if (mode !== 'playlist' || !normalizedUri || isTypeMismatch) {
      setPlaylistTracks([]);
      return;
    }
    let cancelled = false;
    setTracksLoading(true);
    setTracksError(null);
    getPlaylistTracks(normalizedUri)
      .then((tracks) => {
        if (!cancelled) setPlaylistTracks(tracks);
      })
      .catch(() => {
        if (!cancelled) setTracksError('Titel der Playlist konnten nicht geladen werden.');
      })
      .finally(() => {
        if (!cancelled) setTracksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, normalizedUri, isTypeMismatch]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Button bearbeiten</h2>

        <label>
          Name
          <input value={label} onChange={(e) => setLabel(e.target.value)} />
        </label>

        <label>
          Gruppe (optional)
          <input
            placeholder="z. B. Pre-Game oder Game"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
          />
        </label>
        <p className="modal__hint">
          Buttons mit demselben Gruppennamen werden zusammen angezeigt und können
          gemeinsam ein- oder ausgeblendet werden.
        </p>

        <label>Typ</label>
        <div className="mode-toggle">
          <button
            type="button"
            className={`mode-toggle__option ${mode === 'track' ? 'mode-toggle__option--selected' : ''}`}
            onClick={() => setMode('track')}
          >
            🎵 Einzeltitel
          </button>
          <button
            type="button"
            className={`mode-toggle__option ${mode === 'playlist' ? 'mode-toggle__option--selected' : ''}`}
            onClick={() => setMode('playlist')}
          >
            📃 Playlist
          </button>
        </div>
        <p className="modal__hint">
          {mode === 'track'
            ? 'Spielt immer denselben Titel (z. B. Tor, Strafe).'
            : 'Wählt bei jedem Tap zufällig einen noch nicht gespielten Titel aus der Playlist (z. B. Einlaufen, Pause).'}
        </p>

        <label>
          {mode === 'track' ? 'Spotify-Track-Link oder -URI' : 'Spotify-Playlist-Link oder -URI'}
          <input
            placeholder={
              mode === 'track'
                ? 'https://open.spotify.com/track/... oder spotify:track:...'
                : 'https://open.spotify.com/playlist/... oder spotify:playlist:...'
            }
            value={spotifyInput}
            onChange={(e) => setSpotifyInput(e.target.value)}
          />
        </label>
        <p className="modal__hint">
          Einfach den normalen „Link kopieren“ aus Spotify (Teilen) einfügen –
          die App wandelt ihn automatisch in die richtige URI um.
        </p>
        {isUriInvalid && (
          <p className="modal__hint modal__hint--error">
            Das sieht nicht nach einem gültigen Spotify-Link/URI aus.
          </p>
        )}
        {isTypeMismatch && (
          <p className="modal__hint modal__hint--error">
            Das ist ein {detectedType === 'track' ? 'Einzeltitel' : 'Playlist'}-Link,
            der Button ist aber auf „{expectedType === 'track' ? 'Einzeltitel' : 'Playlist'}“
            eingestellt. Bitte Typ oben anpassen oder passenden Link einfügen.
          </p>
        )}

        {mode === 'track' ? (
          <label>
            Startpunkt (Sekunden ab Songbeginn)
            <input
              type="number"
              min={0}
              value={startSeconds}
              onChange={(e) => setStartSeconds(Number(e.target.value))}
            />
          </label>
        ) : (
          <>
            <label>Abspielreihenfolge</label>
            <div className="mode-toggle">
              <button
                type="button"
                className={`mode-toggle__option ${playlistPlaybackOrder === 'random' ? 'mode-toggle__option--selected' : ''}`}
                onClick={() => setPlaylistPlaybackOrder('random')}
              >
                🔀 Zufällig
              </button>
              <button
                type="button"
                className={`mode-toggle__option ${playlistPlaybackOrder === 'sequential' ? 'mode-toggle__option--selected' : ''}`}
                onClick={() => setPlaylistPlaybackOrder('sequential')}
              >
                🔢 Reihenfolge
              </button>
            </div>
            <p className="modal__hint">
              {playlistPlaybackOrder === 'random'
                ? 'Wählt beim Tap einen noch nicht gewählten Titel und aktiviert die Zufallswiedergabe in Spotify.'
                : 'Wählt beim Tap den nächsten noch nicht gewählten Titel und schaltet die Zufallswiedergabe in Spotify aus.'}
            </p>
            <div className="track-start-positions">
              <label>Startpunkte pro Titel (Sekunden ab Songbeginn)</label>
              {tracksLoading && <p className="modal__hint">Lade Titel der Playlist…</p>}
              {tracksError && <p className="modal__hint modal__hint--error">{tracksError}</p>}
              {!tracksLoading && !tracksError && normalizedUri && playlistTracks.length === 0 && (
                <p className="modal__hint">Die Playlist enthält keine Titel.</p>
              )}
              {!tracksLoading && !normalizedUri && (
                <p className="modal__hint">
                  Erst einen Playlist-Link eingeben, um die Titel einzeln einzustellen.
                </p>
              )}
              {playlistTracks.length > 0 && (
                <ul className="track-start-positions__list">
                  {playlistTracks.map((track) => (
                    <li key={track.uri} className="track-start-positions__row">
                      <span className="track-start-positions__name">
                        {track.name}
                        {track.artists ? ` – ${track.artists}` : ''}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={Math.round((trackStartPositions[track.uri] ?? 0) / 1000)}
                        onChange={(e) =>
                          setTrackStartPositions((prev) => ({
                            ...prev,
                            [track.uri]: Math.max(0, Number(e.target.value)) * 1000,
                          }))
                        }
                      />
                      <span className="track-start-positions__unit">Sek.</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        <label>Farbe</label>
        <div className="color-presets">
          {COLOR_PRESETS.map((c) => (
            <button
              key={c}
              className={`color-swatch ${color === c ? 'color-swatch--selected' : ''}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={c}
            />
          ))}
        </div>

        <div className="modal__actions">
          <button className="btn-secondary" onClick={() => onDelete(button.id)}>
            Löschen
          </button>
          <div className="modal__actions-right">
            <button className="btn-secondary" onClick={onClose}>
              Abbrechen
            </button>
            <button
              className="btn-primary"
              disabled={isUriInvalid || isTypeMismatch}
              onClick={() =>
                onSave({
                  ...button,
                  label: label.trim() || button.label,
                  group: group.trim() || undefined,
                  mode,
                  spotifyUri: normalizedUri ?? '',
                  startPositionMs: Math.max(0, startSeconds) * 1000,
                  trackStartPositions: mode === 'playlist' ? trackStartPositions : undefined,
                  playlistPlaybackOrder: mode === 'playlist' ? playlistPlaybackOrder : undefined,
                  color,
                })
              }
            >
              Speichern
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
