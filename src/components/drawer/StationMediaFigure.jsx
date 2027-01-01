import React, { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { fetchStationMedia } from '../../utils/wikidataMedia.js';

/**
 * Loads and displays Wikimedia Commons / Wikidata (P1216) photography for a station,
 * including a skeleton placeholder and Wikipedia / Wikidata attribution links.
 */
export function StationMediaFigure({ station }) {
  const [media, setMedia] = useState(null);
  const [loading, setLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setMedia(null);
    setImgError(false);
    if (!station) return undefined;

    const controller = new AbortController();
    setLoading(true);
    fetchStationMedia(station, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setMedia(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [station?.id]);

  if (loading) {
    return <div className="h-36 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />;
  }

  if (!media?.thumbUrl || imgError) return null;

  return (
    <figure className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
      <img
        src={media.thumbUrl}
        alt={station.name}
        loading="lazy"
        onError={() => setImgError(true)}
        className="h-40 w-full object-cover"
      />
      <figcaption className="flex items-center justify-between gap-2 px-3 py-1.5 text-[10px] text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1 truncate">
          <Camera className="h-3 w-3 shrink-0" />
          {media.source}
        </span>
        <div className="flex shrink-0 items-center gap-2 font-semibold">
          {media.wikipediaUrl && (
            <a
              href={media.wikipediaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline dark:text-sky-400"
            >
              Wikipedia
            </a>
          )}
          {media.wikidataUrl && (
            <a
              href={media.wikidataUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline dark:text-sky-400"
            >
              Wikidata
            </a>
          )}
        </div>
      </figcaption>
    </figure>
  );
}
