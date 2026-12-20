// The Twitch push (NANA_TWITCH_URL): a SECOND encode, separate from the main one. A separate ffmpeg reads the finished path `nana`
// from MediaMTX (RTSP, this machine), decodes on the GPU (NVDEC), scales to 1920x1080 on the GPU (lanczos) and encodes again with
// NVENC at 6000k CBR (Twitch's limit), keyframe every 2 s. Audio is copied from the main encode (AAC 160k 48k stereo is already
// what Twitch wants). The URL holds the stream key: never log it. A failure here never touches the main output.
export function buildTwitchArgs({ rtspUrl, twitchUrl, fps = 30, kbps = 6000, width = 1920, height = 1080 }) {
  return ['-hide_banner', '-loglevel', 'warning', '-nostats', '-progress', 'pipe:1',
    '-rtsp_transport', 'tcp', '-hwaccel', 'cuda', '-hwaccel_output_format', 'cuda', '-i', rtspUrl,
    '-map', '0:v:0', '-map', '0:a:0',
    '-vf', `scale_cuda=${width}:${height}:interp_algo=lanczos:format=nv12`, '-r', String(fps),
    '-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-multipass', 'fullres', '-rc', 'cbr',
    '-b:v', `${kbps}k`, '-maxrate', `${kbps}k`, '-bufsize', `${2 * kbps}k`, '-spatial_aq', '1', '-temporal_aq', '1',
    '-rc-lookahead', '32', '-bf', '3', '-g', String(fps * 2), '-profile:v', 'high',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', '-flags', '+global_header', '-flvflags', 'no_duration_filesize',
    '-f', 'flv', twitchUrl];
}

// Backoff after a push ends: a long healthy run resets it; quick failures wait 5, 10, 20 ... 60 s.
export function nextTwitchWait(prevWait, ranMs) {
  return ranMs > 60000 ? 5000 : Math.min(Math.max(prevWait, 5000) * 2, 60000);
}

// Which pushes to run: one independent encode per platform that has a URL (Twitch rtmp://, Kick rtmps://). Separate processes, so one
// platform failing or reconnecting never stops the other (a tee muxer cannot re-open a dead output). Returns [{ name, args }].
export function buildPushJobs({ rtspUrl, twitchUrl = '', kickUrl = '', fps = 30 }) {
  const jobs = [];
  if (twitchUrl) jobs.push({ name: 'Twitch', url: twitchUrl, args: buildTwitchArgs({ rtspUrl, twitchUrl, fps }) });
  if (kickUrl) jobs.push({ name: 'Kick', url: kickUrl, args: buildTwitchArgs({ rtspUrl, twitchUrl: kickUrl, fps }) });
  return jobs;
}
