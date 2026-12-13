import { useCallback, useEffect, useRef, useState } from 'react';
import { getExtensionForAudioMime } from '../lib/mediaUtils';

export function useAudioRecorder(
  onRecordedFile: (file: File) => void | Promise<void>,
  onError: (code: string | null) => void,
) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const onRecordedFileRef = useRef(onRecordedFile);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onRecordedFileRef.current = onRecordedFile;
    onErrorRef.current = onError;
  }, [onRecordedFile, onError]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (recordingTimerRef.current !== null) {
        window.clearInterval(recordingTimerRef.current);
      }
      const recorder = mediaRecorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        if (recorder.state !== 'inactive') recorder.stop();
        recorder.stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startAudioRecording = useCallback(async () => {
    onErrorRef.current(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onErrorRef.current('workspace.microphoneError');
      return;
    }

    let stream: MediaStream | undefined;
    try {
      const acquiredStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream = acquiredStream;
      if (!mountedRef.current) {
        acquiredStream.getTracks().forEach((track) => track.stop());
        return;
      }

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
          ? 'audio/ogg'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(acquiredStream, { mimeType: preferredMime })
        : new MediaRecorder(acquiredStream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        acquiredStream.getTracks().forEach((track) => track.stop());
        if (recordingTimerRef.current !== null) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        const mimeType = recorder.mimeType || 'audio/webm';
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size > 0) {
          const extension = getExtensionForAudioMime(mimeType);
          const audioFile = new File([blob], `voice-note-${Date.now()}${extension}`, {
            type: mimeType.split(';')[0],
          });
          void Promise.resolve(onRecordedFileRef.current(audioFile)).catch(() => {
            onErrorRef.current('workspace.errors.generic');
          });
        }
        if (mountedRef.current) {
          setIsRecording(false);
          setRecordingSeconds(0);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((seconds) => seconds + 1);
      }, 1000);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (mountedRef.current) onErrorRef.current('workspace.microphoneError');
    }
  }, []);

  const stopAudioRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  return { isRecording, recordingSeconds, startAudioRecording, stopAudioRecording };
}
