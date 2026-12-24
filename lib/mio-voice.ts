/** Browser voice lifecycle. No microphone is opened until listen() is called. */
export type MioState = 'idle' | 'hover' | 'activating' | 'listening' | 'thinking' | 'speaking';
export type MioVoiceEvents = {
  state: (state: MioState) => void;
  level: (level: number) => void;
  transcript: (text: string, final: boolean) => void;
  error: (message: string) => void;
};
export function microphoneLevel(samples: Uint8Array): number {
  if (!samples.length) return 0;
  const power = samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length;
  return Math.min(1, Math.max(0, (Math.sqrt(power) - 0.008) * 5));
}
export class MioVoiceSession {
  private generation = 0;
  private releaseCapture = () => {};
  private stopCapture = () => {};
  private abortRequest: AbortController | null = null;
  private pulse: ReturnType<typeof setTimeout> | undefined;
  constructor(private events: MioVoiceEvents) {}
  cancel() {
    this.generation++;
    this.abortRequest?.abort(); this.abortRequest = null;
    this.releaseCapture(); this.releaseCapture = () => {}; this.stopCapture = () => {};
    clearTimeout(this.pulse);
    window.speechSynthesis?.cancel();
    this.events.level(0); this.events.state('idle');
  }
  stopListening() { this.stopCapture(); }
  private meter(stream: MediaStream) {
    const Audio = window.AudioContext || (window as any).webkitAudioContext;
    if (!Audio) return () => {};
    const context: AudioContext = new Audio();
    const source = context.createMediaStreamSource(stream), analyser = context.createAnalyser();
    analyser.fftSize = 256; source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let frame = 0, last = 0, smoothed = 0;
    const tick = (time: number) => {
      if (time - last > 32) {
        analyser.getByteTimeDomainData(samples);
        smoothed = smoothed * .35 + microphoneLevel(samples) * .65;
        this.events.level(smoothed); last = time;
      }
      frame = requestAnimationFrame(tick);
    };
    void context.resume().catch(() => {}); frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); source.disconnect(); analyser.disconnect(); void context.close().catch(() => {}); this.events.level(0); };
  }
  async listen(serverTranscription: boolean) {
    this.cancel(); const generation = this.generation;
    const current = () => generation === this.generation;
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition && !serverTranscription) {
      this.events.error('La dictée est indisponible dans ce navigateur. Écrivez à Mio ou utilisez un navigateur compatible.'); return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.events.error('Le microphone est indisponible ici. Ouvrez le site en HTTPS ou écrivez votre demande.'); return;
    }
    this.events.state('activating'); const started = Date.now();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}});
      if (!current()) { stream.getTracks().forEach(track => track.stop()); return; }
      let releaseMeter = () => {};
      try { releaseMeter = this.meter(stream); } catch { /* Dictation remains usable without Web Audio. */ }
      let timer: ReturnType<typeof setTimeout> | undefined;
      let abortCapture = () => {};
      const release = () => { clearTimeout(timer); releaseMeter(); stream.getTracks().forEach(track => track.stop()); };
      this.releaseCapture = () => { abortCapture(); release(); };
      await new Promise(resolve => setTimeout(resolve, Math.max(0, 320 - (Date.now() - started))));
      if (!current()) return;
      if (Recognition) {
        const recognition = new Recognition();
        recognition.lang = typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR'; recognition.interimResults = true; recognition.continuous = false;
        let settled = false;
        const finish = () => { release(); this.releaseCapture = () => {}; this.stopCapture = () => {}; };
        recognition.onstart = () => { if (current() && !settled) this.events.state('listening'); };
        recognition.onresult = (event: any) => {
          if (!current() || settled) return;
          let text = '', final = false;
          for (let i = 0; i < event.results.length; i++) { text += event.results[i][0].transcript; final ||= event.results[i].isFinal; }
          if (final && text.trim()) {
            settled = true; recognition.stop(); finish();
            this.events.state('thinking'); this.events.transcript(text.trim(), true);
          } else this.events.transcript(text, false);
        };
        recognition.onerror = (event: any) => {
          if (!current() || settled) return;
          settled = true; finish(); this.events.state('idle');
          this.events.error(event.error === 'not-allowed' || event.error === 'service-not-allowed'
            ? 'Microphone refusé. Autorisez-le dans votre navigateur ou écrivez à Mio.'
            : 'Je n’ai pas pu vous entendre. Réessayez ou écrivez votre demande.');
        };
        recognition.onend = () => { if (!current() || settled) return; settled = true; finish(); this.events.state('idle'); };
        abortCapture = () => { settled = true; recognition.abort(); };
        this.stopCapture = () => recognition.stop();
        recognition.start(); timer = setTimeout(() => this.stopListening(), 60000);
      } else {
        const recorder = new MediaRecorder(stream), chunks: BlobPart[] = [];
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        abortCapture = () => { if (recorder.state !== 'inactive') recorder.stop(); };
        this.stopCapture = abortCapture;
        recorder.onerror = () => { if (!current()) return; this.cancel(); this.events.error('Enregistrement interrompu. Réessayez ou écrivez à Mio.'); };
        recorder.onstop = async () => {
          release(); if (!current()) return;
          this.releaseCapture = () => {}; this.stopCapture = () => {};
          this.events.state('thinking');
          const controller = new AbortController(); this.abortRequest = controller;
          try {
            const file = new Blob(chunks, {type: recorder.mimeType});
            if (!file.size) throw new Error('Aucun son enregistré. Réessayez.');
            const form = new FormData(); form.append('file', file, recorder.mimeType.includes('mp4') ? 'voice.m4a' : 'voice.webm');
            const response = await fetch('/api/transcribe', {method: 'POST', body: form, signal: controller.signal});
            const data = await response.json() as {text?:unknown;error?:string};
            if (!current()) return;
            if (!response.ok) throw new Error(data.error || 'Transcription indisponible.');
            if (typeof data.text !== 'string' || !data.text.trim()) throw new Error('Aucune parole reconnue. Réessayez.');
            this.events.transcript(data.text.trim(), true);
          } catch (error) { if (current()) { this.events.state('idle'); this.events.error((error as Error).message); } }
          finally { if (this.abortRequest === controller) this.abortRequest = null; }
        };
        recorder.start(); this.events.state('listening'); timer = setTimeout(() => this.stopListening(), 60000);
      }
    } catch (error) {
      if (!current()) return;
      this.releaseCapture(); this.releaseCapture = () => {}; this.stopCapture = () => {};
      this.events.state('idle');
      this.events.error((error as Error).name === 'NotAllowedError'
        ? 'Microphone refusé. Autorisez-le dans votre navigateur ou écrivez à Mio.'
        : 'Impossible d’ouvrir le microphone. Vérifiez sa connexion et les autorisations.');
    }
  }
  speak(text: string) {
    this.cancel(); const generation = this.generation;
    if (!window.speechSynthesis) { this.events.error('La lecture vocale est indisponible ici. La réponse reste affichée.'); return; }
    const utterance = new SpeechSynthesisUtterance(text); utterance.lang = typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR';
    utterance.onstart = () => { if (generation === this.generation) this.events.state('speaking'); };
    // Native speech synthesis does not expose PCM audio. Synchronize to real word events.
    utterance.onboundary = () => {
      if (generation !== this.generation) return;
      clearTimeout(this.pulse); this.events.level(.75);
      this.pulse = setTimeout(() => this.events.level(0), 160);
    };
    const end = () => { if (generation === this.generation) { clearTimeout(this.pulse); this.events.level(0); this.events.state('idle'); } };
    utterance.onend = end;
    utterance.onerror = event => { end(); if (generation === this.generation && !['canceled', 'interrupted'].includes(event.error)) this.events.error('Lecture vocale indisponible. La réponse reste affichée.'); };
    window.speechSynthesis.speak(utterance);
  }
}
