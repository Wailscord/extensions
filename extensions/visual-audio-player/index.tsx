import { useEffect, useRef, useState } from "react";
import { defineExtension, type AudioPlayerContext } from "@wailscord/api";
import { barLevels, draw, hexColor, type Look } from "./draw";
import "./style.css";

const FFT_SIZE = 2048;
const WAVE_SAMPLES = 1024;

function animate(canvas: HTMLCanvasElement, analyser: AnalyserNode, look: Look): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  analyser.fftSize = FFT_SIZE;
  const frequencies = new Uint8Array(analyser.frequencyBinCount), samples = new Uint8Array(analyser.fftSize);
  let frame = 0;
  const next = () => {
    frame = requestAnimationFrame(next);
    const { clientWidth: width, clientHeight: height } = canvas, scale = devicePixelRatio;
    if (canvas.width !== Math.round(width * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    analyser.getByteFrequencyData(frequencies);
    analyser.getByteTimeDomainData(samples);
    draw(context, width, height, look, barLevels(frequencies, analyser.context.sampleRate), samples.subarray(0, WAVE_SAMPLES));
  };
  next();
  return () => cancelAnimationFrame(frame);
}

function Visualizer({ playing, getAnalyser, look }: AudioPlayerContext & { look: Look }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode>();
  const { bars, wave, barColor, waveColor, gradient } = look;

  useEffect(() => {
    if (!playing || analyser) return;
    let live = true;
    getAnalyser().then((node) => { if (live) setAnalyser(node); }, (error: unknown) => console.error(error));
    return () => { live = false; };
  }, [playing, analyser, getAnalyser]);

  useEffect(() => {
    if (!playing || !analyser || !canvas.current) return;
    return animate(canvas.current, analyser, { bars, wave, barColor, waveColor, gradient });
  }, [playing, analyser, bars, wave, barColor, waveColor, gradient]);

  return analyser ? <canvas ref={canvas} className="visual-audio-player" aria-hidden /> : null;
}

export default defineExtension(({ settings, ui }) => {
  ui.addSlot("attachment.audio", (props) => {
    const { bars, wave, barColor, waveColor, gradient } = settings.use();
    if (bars === false && wave === false) return null;
    return <Visualizer {...props} look={{
      bars: bars !== false, wave: wave !== false, gradient: gradient !== false, barColor: hexColor(barColor, "#5865f2"), waveColor: hexColor(waveColor, "#ffffff"),
    }} />;
  });
});
