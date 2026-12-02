import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeMediaUrl } from '../url.js';

export interface VideoProps {
  sourceType: 'youtube' | 'vimeo' | 'file';
  url: string;
  aspectRatio: '16/9' | '4/3' | '1/1' | '21/9';
  poster?: string;
  /** Accessible name for the player (review P3-3). */
  title?: string;
  /** WebVTT captions URL, self-hosted video only. */
  captions?: string;
  autoplay: 'no' | 'yes';
  muted: 'no' | 'yes';
  loop: 'no' | 'yes';
  controls: 'yes' | 'no';
  customClass?: string;
}

/** Extract an 11-char YouTube video ID from common watch/share/embed/shorts URLs. */
export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const segment = parts[1] ?? '';
      if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'v')) {
        return /^[a-zA-Z0-9_-]{11}$/.test(segment) ? segment : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** Extract a numeric Vimeo video ID from vimeo.com or player.vimeo.com URLs. */
export function extractVimeoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = parsed.pathname.match(/\/(\d+)(?:$|\/)/);
      return match?.[1] ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Bricks-aligned Video element supporting YouTube, Vimeo, and self-hosted MP4/WebM
 * with essential playback and aspect-ratio controls.
 */
export const Video: ComponentConfig<VideoProps> = {
  label: 'Video',
  fields: {
    sourceType: {
      type: 'select',
      label: 'Source',
      options: [
        { label: 'YouTube', value: 'youtube' },
        { label: 'Vimeo', value: 'vimeo' },
        { label: 'Self-hosted (MP4 / WebM)', value: 'file' },
      ],
    },
    url: {
      type: 'text',
      label: 'Video URL or ID',
      placeholder: 'https://www.youtube.com/watch?v=…',
    },
    aspectRatio: {
      type: 'select',
      label: 'Aspect ratio',
      options: [
        { label: '16:9 (Widescreen)', value: '16/9' },
        { label: '4:3 (Standard)', value: '4/3' },
        { label: '1:1 (Square)', value: '1/1' },
        { label: '21:9 (Ultrawide)', value: '21/9' },
      ],
    },
    poster: {
      type: 'text',
      label: 'Poster image URL (optional, self-hosted)',
      placeholder: 'https://…',
    },
    title: { type: 'text', label: 'Video title (read by screen readers)' },
    captions: { type: 'text', label: 'Captions file URL (.vtt, self-hosted video only)' },
    controls: {
      type: 'radio',
      label: 'Player controls',
      options: [
        { label: 'Show', value: 'yes' },
        { label: 'Hide', value: 'no' },
      ],
    },
    autoplay: {
      type: 'radio',
      label: 'Autoplay',
      options: [
        { label: 'No', value: 'no' },
        { label: 'Yes', value: 'yes' },
      ],
    },
    muted: {
      type: 'radio',
      label: 'Muted',
      options: [
        { label: 'No', value: 'no' },
        { label: 'Yes', value: 'yes' },
      ],
    },
    loop: {
      type: 'radio',
      label: 'Loop',
      options: [
        { label: 'No', value: 'no' },
        { label: 'Yes', value: 'yes' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
  },
  defaultProps: {
    sourceType: 'youtube',
    // Empty by default: authors paste their own link (the editor shows a placeholder until then).
    url: '',
    aspectRatio: '16/9',
    poster: '',
    controls: 'yes',
    autoplay: 'no',
    muted: 'no',
    loop: 'no',
    customClass: '',
  },
  render: ({
    id,
    sourceType = 'youtube',
    url,
    aspectRatio = '16/9',
    poster,
    title,
    captions,
    controls = 'yes',
    autoplay = 'no',
    muted = 'no',
    loop = 'no',
    customClass,
  }) => {
    const className = ['bs-video', customClass?.trim()].filter(Boolean).join(' ');
    const wrapStyle: React.CSSProperties = { aspectRatio };

    const isAutoplay = autoplay === 'yes';
    const isMuted = muted === 'yes' || isAutoplay; // browsers require muted for autoplay
    const isLoop = loop === 'yes';
    const showControls = controls !== 'no';

    let embedNode: React.ReactNode = null;

    if (sourceType === 'youtube') {
      const ytId = extractYouTubeId(url || '');
      if (ytId) {
        const params = new URLSearchParams({
          controls: showControls ? '1' : '0',
          autoplay: isAutoplay ? '1' : '0',
          mute: isMuted ? '1' : '0',
          loop: isLoop ? '1' : '0',
          rel: '0',
        });
        if (isLoop) params.set('playlist', ytId);
        embedNode = (
          <iframe
            className="bs-video__embed"
            src={`https://www.youtube-nocookie.com/embed/${ytId}?${params.toString()}`}
            title={title?.trim() || 'YouTube video player'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        );
      }
    } else if (sourceType === 'vimeo') {
      const vimeoId = extractVimeoId(url || '');
      if (vimeoId) {
        const params = new URLSearchParams({
          controls: showControls ? '1' : '0',
          autoplay: isAutoplay ? '1' : '0',
          muted: isMuted ? '1' : '0',
          loop: isLoop ? '1' : '0',
        });
        embedNode = (
          <iframe
            className="bs-video__embed"
            src={`https://player.vimeo.com/video/${vimeoId}?${params.toString()}`}
            title={title?.trim() || 'Vimeo video player'}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        );
      }
    } else if (sourceType === 'file') {
      const safeSrc = isSafeMediaUrl(url) ? url.trim() : '';
      const safePoster = poster && isSafeMediaUrl(poster) ? poster.trim() : undefined;
      const safeCaptions = captions && isSafeMediaUrl(captions) ? captions.trim() : '';
      if (safeSrc) {
        embedNode = (
          <video
            aria-label={title?.trim() || 'Video'}
            className="bs-video__embed"
            src={safeSrc}
            poster={safePoster}
            controls={showControls}
            autoPlay={isAutoplay}
            muted={isMuted}
            loop={isLoop}
            preload={isAutoplay ? 'auto' : safePoster ? 'none' : 'metadata'}
            playsInline
          >
            {safeCaptions ? <track kind="captions" src={safeCaptions} label="Captions" default /> : null}
          </video>
        );
      }
    }

    return (
      <div id={id} className={className} style={wrapStyle}>
        {embedNode || (
          <div className="bs-video__placeholder">
            Enter a valid {sourceType} video URL to preview
          </div>
        )}
      </div>
    );
  },
};
