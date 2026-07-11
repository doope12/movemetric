import { useRef, useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Square, AlertTriangle, CheckCircle2, Timer, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getExercise } from "@/lib/exercises";

interface SessionStats {
  reps: number;
  errors: number;
  maxAngle: number;
  avgAngle: number;
  duration: number;
  angleHistory: number[];
  asymmetryIndex: number;
  fatigueEvents: number;
  qualityPct: number;
}

// Angle calculation between three points
function calculateAngle(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
): number {
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180) / Math.PI);
  if (angle > 180) angle = 360 - angle;
  return angle;
}

// Smoothing: exponential moving average
function ema(prev: number, next: number, alpha = 0.3): number {
  return alpha * next + (1 - alpha) * prev;
}

// Detect fatigue: velocity variance over last N angles
function detectFatigue(history: number[], windowSize = 30): boolean {
  if (history.length < windowSize) return false;
  const window = history.slice(-windowSize);
  const mean = window.reduce((a, b) => a + b, 0) / window.length;
  const variance = window.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / window.length;
  return variance > 120;
}

// Primary landmark indices per exercise for highlighting
const exercisePrimaryLandmarks: Record<string, number[]> = {
  "squat": [23, 24, 25, 26, 27, 28],
  "pushup": [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28],
  "bicep-curl": [11, 12, 13, 14, 15, 16],
  "shoulder-press": [11, 12, 13, 14, 15, 16, 23, 24],
  "lateral-raise": [11, 12, 13, 14, 15, 16, 23, 24],
  "lunge": [11, 12, 23, 24, 25, 26, 27, 28],
  "rdl": [11, 12, 23, 24, 25, 26],
  "glute-bridge": [11, 12, 23, 24, 25, 26],
  "calf-raise": [25, 26, 27, 28, 29, 30, 31, 32],
  "plank": [11, 12, 23, 24, 25, 26, 27, 28],
  "jumping-jack": [11, 12, 15, 16, 23, 24, 27, 28],
  "mountain-climber": [11, 12, 23, 24, 25, 26, 27, 28],
  "high-knees": [11, 12, 23, 24, 25, 26],
  "sit-up": [11, 12, 23, 24, 25, 26],
  "wall-sit": [23, 24, 25, 26, 27, 28],
  "side-plank": [11, 12, 23, 24, 27, 28],
};

// Exercises scored as a timed hold rather than rep counts
const timedHoldExercises = new Set(["plank", "wall-sit", "side-plank"]);

// Primary connections per exercise for highlighting
const exercisePrimaryConnections: Record<string, [number, number][]> = {
  "squat": [[24,26],[26,28],[23,25],[25,27]],
  "pushup": [[12,14],[14,16],[11,13],[13,15],[12,24],[11,23],[24,26],[23,25],[26,28],[25,27]],
  "bicep-curl": [[12,14],[14,16],[11,13],[13,15]],
  "shoulder-press": [[12,14],[14,16],[11,13],[13,15],[12,24],[11,23]],
  "lateral-raise": [[12,14],[14,16],[11,13],[13,15],[12,24],[11,23]],
  "lunge": [[24,26],[26,28],[23,25],[25,27],[12,24],[11,23]],
  "rdl": [[12,24],[24,26],[11,23],[23,25]],
  "glute-bridge": [[12,24],[24,26],[11,23],[23,25]],
  "calf-raise": [[26,28],[25,27],[28,32],[27,31]],
  "plank": [[12,24],[11,23],[24,26],[23,25],[26,28],[25,27]],
  "jumping-jack": [[12,16],[11,15],[12,24],[11,23],[24,28],[23,27]],
  "mountain-climber": [[12,24],[11,23],[24,26],[23,25],[26,28],[25,27]],
  "high-knees": [[12,24],[11,23],[24,26],[23,25]],
  "sit-up": [[12,24],[11,23],[24,26],[23,25]],
  "wall-sit": [[24,26],[26,28],[23,25],[25,27]],
  "side-plank": [[12,24],[11,23],[24,28],[23,27]],
};

// Draw an angle arc on the canvas
function drawAngleArc(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  angle: number,
  color: string
) {
  const radius = 28;
  const startAngle = Math.atan2(a.y - b.y, a.x - b.x);
  const endAngle = Math.atan2(c.y - b.y, c.x - b.x);

  ctx.beginPath();
  ctx.arc(b.x, b.y, radius, startAngle, endAngle, false);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw angle text
  const midAngle = (startAngle + endAngle) / 2;
  const textX = b.x + Math.cos(midAngle) * (radius + 16);
  const textY = b.y + Math.sin(midAngle) * (radius + 16);
  ctx.font = "bold 13px monospace";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${Math.round(angle)}°`, textX, textY);
}

// Joint label names for landmark indices
const jointLabels: Record<number, string> = {
  11: "L.Shoulder", 12: "R.Shoulder",
  13: "L.Elbow", 14: "R.Elbow",
  15: "L.Wrist", 16: "R.Wrist",
  23: "L.Hip", 24: "R.Hip",
  25: "L.Knee", 26: "R.Knee",
  27: "L.Ankle", 28: "R.Ankle",
  29: "L.Heel", 30: "R.Heel",
  31: "L.Foot", 32: "R.Foot",
};

export default function Session() {
  const { exerciseId } = useParams();
  const navigate = useNavigate();
  const exercise = getExercise(exerciseId);
  const isPlank = timedHoldExercises.has(exerciseId ?? "");

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const poseLandmarkerRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingUrlRef = useRef<string | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentAngle, setCurrentAngle] = useState(0);
  const [formStatus, setFormStatus] = useState<"good" | "warning" | "error">("good");
  const [feedback, setFeedback] = useState("");
  const [sessionActive, setSessionActive] = useState(true);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [liveStats, setLiveStats] = useState({ reps: 0, errors: 0, asymmetry: 0 });
  const [fatigueAlert, setFatigueAlert] = useState(false);

  const repPhaseRef = useRef<"up" | "down">("down");
  const anglesRef = useRef<number[]>([]);
  const errorsRef = useRef(0);
  const repsRef = useRef(0);
  const smoothedAngleRef = useRef(0);
  const lastErrorFrameRef = useRef(-30);
  const frameCountRef = useRef(0);
  const fatigueEventsRef = useRef(0);
  const lastFatigueCheckRef = useRef(0);
  const errorTimestampsRef = useRef<number[]>([]);
  const errorMessagesRef = useRef<string[]>([]);

  const leftAnglesRef = useRef<number[]>([]);
  const rightAnglesRef = useRef<number[]>([]);

  // Per-rep depth/lockout tracking (squat half-rep, glute-bridge partial-rep)
  const repCycleMinRef = useRef(999);
  const repCycleMaxRef = useRef(0);
  // Plank hold time in seconds (accumulates only while the body line is good)
  const holdSecondsRef = useRef(0);

  const elapsedRef = useRef(0);
  useEffect(() => {
    if (!sessionActive) return;
    const interval = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedTime((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionActive]);

  const formatTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  useEffect(() => {
    let stream: MediaStream | null = null;

    async function init() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }

        const vision = await import("@mediapipe/tasks-vision");
        const { PoseLandmarker, FilesetResolver } = vision;

        const filesetResolver = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );

        // Use the FULL (heavy) model for maximum accuracy
        const poseLandmarker = await PoseLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.6,
          minPosePresenceConfidence: 0.6,
          minTrackingConfidence: 0.6,
        });

        poseLandmarkerRef.current = poseLandmarker;
        setLoading(false);

        const canvas = canvasRef.current!;
        const ctx = canvas.getContext("2d")!;
        try {
          const canvasStream = canvas.captureStream(25);
          const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
            ? "video/webm;codecs=vp9"
            : MediaRecorder.isTypeSupported("video/webm")
            ? "video/webm"
            : "video/mp4";
          const recorder = new MediaRecorder(canvasStream, { mimeType, videoBitsPerSecond: 800_000 });
          recordingChunksRef.current = [];
          recorder.ondataavailable = (e) => { if (e.data.size > 0) recordingChunksRef.current.push(e.data); };
          recorder.onstop = () => {
            const blob = new Blob(recordingChunksRef.current, { type: mimeType });
            recordingUrlRef.current = URL.createObjectURL(blob);
          };
          recorder.start(500);
          mediaRecorderRef.current = recorder;
        } catch (_) {}

        const primaryLandmarkSet = new Set(exercisePrimaryLandmarks[exerciseId ?? ""] ?? []);
        const primaryConnectionSet = new Set(
          (exercisePrimaryConnections[exerciseId ?? ""] ?? []).map(([a, b]) => `${a}-${b}`)
        );

        let lastTimestamp = -1;

        function detect() {
          const video = videoRef.current;
          if (!video || video.readyState < 2) {
            animFrameRef.current = requestAnimationFrame(detect);
            return;
          }

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;

          const now = performance.now();
          if (now === lastTimestamp) {
            animFrameRef.current = requestAnimationFrame(detect);
            return;
          }
          const deltaSec = lastTimestamp > 0 ? Math.min((now - lastTimestamp) / 1000, 0.25) : 0;
          lastTimestamp = now;
          frameCountRef.current += 1;

          const results = poseLandmarker.detectForVideo(video, now);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.save();
          ctx.scale(-1, 1);
          ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height);
          ctx.restore();

          if (results.landmarks && results.landmarks.length > 0) {
            const landmarks = results.landmarks[0];
            const worldLandmarks = results.worldLandmarks?.[0];

            const mx = (x: number) => (1 - x) * canvas.width;
            const my = (y: number) => y * canvas.height;

            // Determine status color
            const getColor = (isPrimary: boolean) => {
              if (!isPrimary) return "rgba(255,255,255,0.15)";
              if (formStatus === "error") return "hsl(0, 72%, 60%)";
              if (formStatus === "warning") return "hsl(43, 95%, 52%)";
              return "hsl(174, 62%, 45%)";
            };

            // Draw ALL skeleton connections
            for (const connection of PoseLandmarker.POSE_CONNECTIONS) {
              const start = landmarks[connection.start];
              const end = landmarks[connection.end];
              if (start && end) {
                const key1 = `${connection.start}-${connection.end}`;
                const key2 = `${connection.end}-${connection.start}`;
                const isPrimary = primaryConnectionSet.has(key1) || primaryConnectionSet.has(key2);

                ctx.beginPath();
                ctx.moveTo(mx(start.x), my(start.y));
                ctx.lineTo(mx(end.x), my(end.y));
                ctx.strokeStyle = getColor(isPrimary);
                ctx.lineWidth = isPrimary ? 3.5 : 1.5;
                ctx.stroke();
              }
            }

            // Draw landmarks with differentiation
            for (let i = 0; i < landmarks.length; i++) {
              const lm = landmarks[i];
              const isPrimary = primaryLandmarkSet.has(i);
              const vis = lm.visibility ?? 1;
              if (vis < 0.3) continue;

              const px = mx(lm.x);
              const py = my(lm.y);

              if (isPrimary) {
                // Glow ring for primary landmarks
                ctx.beginPath();
                ctx.arc(px, py, 8, 0, 2 * Math.PI);
                ctx.fillStyle = `${getColor(true)}33`;
                ctx.fill();

                ctx.beginPath();
                ctx.arc(px, py, 5, 0, 2 * Math.PI);
                ctx.fillStyle = getColor(true);
                ctx.fill();
                ctx.strokeStyle = "rgba(255,255,255,0.9)";
                ctx.lineWidth = 2;
                ctx.stroke();

                // Joint label
                if (jointLabels[i] && frameCountRef.current % 2 === 0) {
                  ctx.font = "bold 10px sans-serif";
                  ctx.fillStyle = "rgba(255,255,255,0.85)";
                  ctx.textAlign = "center";
                  ctx.fillText(jointLabels[i], px, py - 12);
                }
              } else {
                ctx.beginPath();
                ctx.arc(px, py, 3, 0, 2 * Math.PI);
                ctx.fillStyle = `rgba(255,255,255,${Math.max(0.2, vis * 0.5)})`;
                ctx.fill();
              }
            }

            let angle = 0;
            let leftAngle = 0;
            let rightAngle = 0;
            let status: "good" | "warning" | "error" = "good";
            let fb = "";
            let angleArcPoints: { a: {x:number,y:number}; b: {x:number,y:number}; c: {x:number,y:number} } | null = null;

            const frame = frameCountRef.current;
            const canCountError = frame - lastErrorFrameRef.current > 45;

            if (exerciseId === "squat") {
              // Squat: hip-knee-ankle angle, both legs. Depth is GOOD.
              const rHip = landmarks[24], rKnee = landmarks[26], rAnkle = landmarks[28];
              const lHip = landmarks[23], lKnee = landmarks[25], lAnkle = landmarks[27];

              if (rHip && rKnee && rAnkle) {
                rightAngle = calculateAngle(
                  { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }, { x: rAnkle.x, y: rAnkle.y }
                );
                angleArcPoints = { a: { x: mx(rHip.x), y: my(rHip.y) }, b: { x: mx(rKnee.x), y: my(rKnee.y) }, c: { x: mx(rAnkle.x), y: my(rAnkle.y) } };
              }
              if (lHip && lKnee && lAnkle) {
                leftAngle = calculateAngle(
                  { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }, { x: lAnkle.x, y: lAnkle.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              // Track the deepest point of the current rep
              repCycleMinRef.current = Math.min(repCycleMinRef.current, sa);

              if (sa < 140 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 160 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                if (repCycleMinRef.current <= 100) {
                  repsRef.current += 1;
                } else if (repCycleMinRef.current > 110 && canCountError) {
                  status = "warning";
                  fb = "Half rep — go deeper next time";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Half rep — squat depth above parallel");
                  lastErrorFrameRef.current = frame;
                }
                repCycleMinRef.current = 999;
              }

              if (!fb) {
                if (sa > 160) {
                  fb = "Ready — sit back and down";
                } else if (sa <= 95) {
                  fb = "Great depth — drive up through heels!";
                } else if (sa >= 100 && sa <= 140) {
                  fb = "Deeper — hips below parallel";
                }
              }

              // Knee valgus
              if (rKnee && rAnkle && lKnee && lAnkle) {
                const rValgus = Math.abs(rKnee.x - rAnkle.x);
                const lValgus = Math.abs(lKnee.x - lAnkle.x);
                if ((rValgus > 0.05 || lValgus > 0.05) && canCountError) {
                  status = "warning";
                  fb = "Drive knees out — don't let them cave";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Knees caving inward — drive them out");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "pushup") {
              // Push-up: shoulder-elbow-wrist angle both arms, body roughly horizontal
              const rShoulder = landmarks[12], rElbow = landmarks[14], rWrist = landmarks[16];
              const lShoulder = landmarks[11], lElbow = landmarks[13], lWrist = landmarks[15];

              if (rShoulder && rElbow && rWrist) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rElbow.x, y: rElbow.y }, { x: rWrist.x, y: rWrist.y }
                );
                angleArcPoints = { a: { x: mx(rShoulder.x), y: my(rShoulder.y) }, b: { x: mx(rElbow.x), y: my(rElbow.y) }, c: { x: mx(rWrist.x), y: my(rWrist.y) } };
              }
              if (lShoulder && lElbow && lWrist) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lElbow.x, y: lElbow.y }, { x: lWrist.x, y: lWrist.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 95 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 160 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
              }

              if (sa > 160) {
                fb = "Locked out — lower with control";
              } else if (sa <= 95) {
                fb = "Great depth — press up!";
              } else if (repPhaseRef.current === "up" && sa >= 140) {
                fb = "Lock it out at the top";
              } else {
                fb = "Lower — chest to the floor";
              }

              // Hip sag check: shoulder-hip-ankle body line
              const rHip = landmarks[24], rAnkle = landmarks[28];
              const lHip = landmarks[23], lAnkle = landmarks[27];
              if (rShoulder && rHip && rAnkle && lShoulder && lHip && lAnkle) {
                const rBody = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rAnkle.x, y: rAnkle.y }
                );
                const lBody = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lAnkle.x, y: lAnkle.y }
                );
                const bodyLine = (rBody + lBody) / 2;
                if (bodyLine < 160 && canCountError) {
                  status = "warning";
                  fb = "Hips sagging — squeeze your glutes";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Hips sagging during push-up — squeeze your glutes");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "bicep-curl") {
              // Bicep curl: shoulder-elbow-wrist angle both arms
              const rShoulder = landmarks[12], rElbow = landmarks[14], rWrist = landmarks[16];
              const lShoulder = landmarks[11], lElbow = landmarks[13], lWrist = landmarks[15];

              if (rShoulder && rElbow && rWrist) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rElbow.x, y: rElbow.y }, { x: rWrist.x, y: rWrist.y }
                );
                angleArcPoints = { a: { x: mx(rShoulder.x), y: my(rShoulder.y) }, b: { x: mx(rElbow.x), y: my(rElbow.y) }, c: { x: mx(rWrist.x), y: my(rWrist.y) } };
              }
              if (lShoulder && lElbow && lWrist) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lElbow.x, y: lElbow.y }, { x: lWrist.x, y: lWrist.y }
                );
              }

              angle = rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 60 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 150 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
              }

              if (sa > 150) {
                fb = "Full stretch — curl it up";
              } else if (sa < 60) {
                fb = "Squeeze at the top";
              } else {
                fb = "Control the negative";
              }

              // Shoulder elevation cheat check
              const rShoulder2 = landmarks[12], rHip2 = landmarks[24];
              if (rShoulder2 && rHip2) {
                const shoulderRise = rHip2.y - rShoulder2.y;
                if (shoulderRise < 0.25 && canCountError) {
                  status = "warning";
                  fb = "Shoulders creeping up — don't swing the weight";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Shoulders creeping up — swinging the weight");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "shoulder-press") {
              // Shoulder press: hip-shoulder-wrist angle, overhead press
              const rHip = landmarks[24], rShoulder = landmarks[12], rWrist = landmarks[16];
              const lHip = landmarks[23], lShoulder = landmarks[11], lWrist = landmarks[15];

              if (rHip && rShoulder && rWrist) {
                rightAngle = calculateAngle(
                  { x: rHip.x, y: rHip.y }, { x: rShoulder.x, y: rShoulder.y }, { x: rWrist.x, y: rWrist.y }
                );
                angleArcPoints = { a: { x: mx(rHip.x), y: my(rHip.y) }, b: { x: mx(rShoulder.x), y: my(rShoulder.y) }, c: { x: mx(rWrist.x), y: my(rWrist.y) } };
              }
              if (lHip && lShoulder && lWrist) {
                leftAngle = calculateAngle(
                  { x: lHip.x, y: lHip.y }, { x: lShoulder.x, y: lShoulder.y }, { x: lWrist.x, y: lWrist.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa > 150 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
                repsRef.current += 1;
              } else if (sa < 100 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
              }

              if (sa >= 150) {
                fb = "Good lockout!";
              } else if (sa < 100) {
                fb = "Ready — press up";
              } else {
                fb = "Press to full lockout overhead";
              }

              // Back-lean check
              const lEar = landmarks[7], rEar = landmarks[8];
              if (lEar && rEar && lHip && rHip) {
                const hipMidX = (lHip.x + rHip.x) / 2;
                const earMidX = (lEar.x + rEar.x) / 2;
                const hipMidY = (lHip.y + rHip.y) / 2;
                const earMidY = (lEar.y + rEar.y) / 2;
                const leanDeg = Math.abs(Math.atan2(earMidX - hipMidX, earMidY - hipMidY) * 180 / Math.PI);
                if (leanDeg > 10 && canCountError) {
                  status = "warning";
                  fb = "Leaning back — brace your core";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Leaning back on the press — brace your core");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "lateral-raise") {
              // Lateral raise: hip-shoulder-wrist angle, both arms tracked
              const rHip = landmarks[24], rShoulder = landmarks[12], rWrist = landmarks[16];
              const lHip = landmarks[23], lShoulder = landmarks[11], lWrist = landmarks[15];

              if (rHip && rShoulder && rWrist) {
                rightAngle = calculateAngle(
                  { x: rHip.x, y: rHip.y }, { x: rShoulder.x, y: rShoulder.y }, { x: rWrist.x, y: rWrist.y }
                );
                angleArcPoints = { a: { x: mx(rHip.x), y: my(rHip.y) }, b: { x: mx(rShoulder.x), y: my(rShoulder.y) }, c: { x: mx(rWrist.x), y: my(rWrist.y) } };
              }
              if (lHip && lShoulder && lWrist) {
                leftAngle = calculateAngle(
                  { x: lHip.x, y: lHip.y }, { x: lShoulder.x, y: lShoulder.y }, { x: lWrist.x, y: lWrist.y }
                );
              }

              angle = rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa > 68 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
                repsRef.current += 1;
              } else if (sa < 25 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
              }

              if (sa > 105 && canCountError) {
                status = "warning";
                fb = "Slightly high — stop at shoulder height";
                errorsRef.current += 1;
                errorTimestampsRef.current.push(elapsedRef.current);
                errorMessagesRef.current.push("Raised past shoulder height — stop at shoulder level");
                lastErrorFrameRef.current = frame;
              } else if (sa > 105) {
                status = "warning";
                fb = "Slightly high — stop at shoulder height";
              } else if (repPhaseRef.current === "up" && sa < 48) {
                status = "warning";
                fb = "Raise higher — aim for shoulder height";
              } else if (sa >= 65 && sa <= 100) {
                fb = "Perfect height — control it down";
              }

              // Torso sway check
              const lEar = landmarks[7], rEar = landmarks[8];
              const lHip2 = landmarks[23], rHip2 = landmarks[24];
              if (lEar && rEar && lHip2 && rHip2) {
                const hipMidY = (lHip2.y + rHip2.y) / 2;
                const earMidY = (lEar.y + rEar.y) / 2;
                const hipMidX = (lHip2.x + rHip2.x) / 2;
                const earMidX = (lEar.x + rEar.x) / 2;
                const leanDeg = Math.abs(Math.atan2(earMidX - hipMidX, earMidY - hipMidY) * 180 / Math.PI);
                if (leanDeg > 12 && canCountError) {
                  status = "warning";
                  fb = "Stand tall — no swinging";
                }
              }

            } else if (exerciseId === "lunge") {
              // Lunge: front-knee hip-knee-ankle angle + knee tracking, torso, hips
              const rHip = landmarks[24], rKnee = landmarks[26], rAnkle = landmarks[28];
              const lHip = landmarks[23], lKnee = landmarks[25], lAnkle = landmarks[27];

              if (rHip && rKnee && rAnkle) {
                rightAngle = calculateAngle(
                  { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }, { x: rAnkle.x, y: rAnkle.y }
                );
                angleArcPoints = { a: { x: mx(rHip.x), y: my(rHip.y) }, b: { x: mx(rKnee.x), y: my(rKnee.y) }, c: { x: mx(rAnkle.x), y: my(rAnkle.y) } };
              }
              if (lHip && lKnee && lAnkle) {
                leftAngle = calculateAngle(
                  { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }, { x: lAnkle.x, y: lAnkle.y }
                );
              }

              angle = rightAngle || leftAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 100 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 160 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
              }

              if (sa > 160) {
                fb = "Ready — step and drop";
              } else if (sa <= 100) {
                fb = "Good depth — drive back up";
              } else {
                fb = "Lower — front knee to 90°";
              }

              // Knee tracking check
              if (rKnee && rAnkle) {
                const valgus = Math.abs(rKnee.x - rAnkle.x);
                if (valgus > 0.04 && canCountError) {
                  status = "warning";
                  fb = "Knee caving — track it over your toes";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Front knee caving — keep it tracking over toes");
                  lastErrorFrameRef.current = frame;
                }
              }

              // Torso check
              const lShoulder = landmarks[11], rShoulder = landmarks[12];
              if (lHip && rHip && lShoulder && rShoulder) {
                const hipMidX = (lHip.x + rHip.x) / 2;
                const shoulderMidX = (lShoulder.x + rShoulder.x) / 2;
                const trunkLean = Math.abs(shoulderMidX - hipMidX);
                if (trunkLean > 0.06 && canCountError && status === "good") {
                  status = "warning";
                  fb = "Torso tall — keep your chest up";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Torso tipping forward on the lunge");
                  lastErrorFrameRef.current = frame;
                }
              }

              // Hip level check
              if (lHip && rHip) {
                const pelvicDrop = Math.abs(lHip.y - rHip.y);
                if (pelvicDrop > 0.04 && canCountError && status === "good") {
                  status = "warning";
                  fb = "Hips level — brace your core";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Hips dipping to one side on the lunge");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "rdl") {
              // Romanian deadlift: shoulder-hip-knee hinge angle
              const rShoulder = landmarks[12], rHip = landmarks[24], rKnee = landmarks[26];
              const lShoulder = landmarks[11], lHip = landmarks[23], lKnee = landmarks[25];

              if (rShoulder && rHip && rKnee) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }
                );
                angleArcPoints = { a: { x: mx(rShoulder.x), y: my(rShoulder.y) }, b: { x: mx(rHip.x), y: my(rHip.y) }, c: { x: mx(rKnee.x), y: my(rKnee.y) } };
              }
              if (lShoulder && lHip && lKnee) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }
                );
              }

              angle = rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 100 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 165 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
                fb = "Full lockout — squeeze glutes";
              }

              if (!fb) {
                if (sa > 165) {
                  fb = "Push hips back";
                } else if (sa <= 100) {
                  fb = "Deep stretch — drive hips forward";
                } else {
                  fb = "Good hinge — keep pushing hips back";
                }
              }

            } else if (exerciseId === "glute-bridge") {
              // Glute bridge / hip thrust: shoulder-hip-knee extension angle
              const rShoulder = landmarks[12], rHip = landmarks[24], rKnee = landmarks[26];
              const lShoulder = landmarks[11], lHip = landmarks[23], lKnee = landmarks[25];

              if (rShoulder && rHip && rKnee) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }
                );
                angleArcPoints = { a: { x: mx(rShoulder.x), y: my(rShoulder.y) }, b: { x: mx(rHip.x), y: my(rHip.y) }, c: { x: mx(rKnee.x), y: my(rKnee.y) } };
              }
              if (lShoulder && lHip && lKnee) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }
                );
              }

              angle = rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              // Track the highest extension reached this cycle
              repCycleMaxRef.current = Math.max(repCycleMaxRef.current, sa);

              if (sa > 165 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
                repsRef.current += 1;
                fb = "Full lockout — squeeze!";
              } else if (sa < 140) {
                if (repPhaseRef.current === "up") {
                  repPhaseRef.current = "down";
                } else if (repCycleMaxRef.current >= 148 && repCycleMaxRef.current < 165 && canCountError) {
                  status = "warning";
                  fb = "Partial rep — get hips higher";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Partial bridge — hips never reached lockout");
                  lastErrorFrameRef.current = frame;
                }
                repCycleMaxRef.current = 0;
              }

              if (!fb) {
                if (sa > 165) {
                  fb = "Full lockout — squeeze!";
                } else if (sa < 140) {
                  fb = "Drive hips up";
                } else {
                  fb = "Almost there — push through the heels";
                }
              }

            } else if (exerciseId === "calf-raise") {
              // Bilateral calf raise: track ankle(27,28) and heel(29,30) height
              const rKnee = landmarks[26], rAnkle = landmarks[28], rHeel = landmarks[30];
              const lKnee = landmarks[25], lAnkle = landmarks[27], lHeel = landmarks[29];

              // Use knee-ankle-heel angle as proxy for heel height
              if (rKnee && rAnkle && rHeel) {
                rightAngle = calculateAngle(
                  { x: rKnee.x, y: rKnee.y }, { x: rAnkle.x, y: rAnkle.y }, { x: rHeel.x, y: rHeel.y }
                );
                angleArcPoints = { a: { x: mx(rKnee.x), y: my(rKnee.y) }, b: { x: mx(rAnkle.x), y: my(rAnkle.y) }, c: { x: mx(rHeel.x), y: my(rHeel.y) } };
              }
              if (lKnee && lAnkle && lHeel) {
                leftAngle = calculateAngle(
                  { x: lKnee.x, y: lKnee.y }, { x: lAnkle.x, y: lAnkle.y }, { x: lHeel.x, y: lHeel.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 140 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
                repsRef.current += 1;
              } else if (sa > 165 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
              }

              if (sa < 140) {
                fb = "Good height — hold at the top";
              } else if (sa > 165) {
                fb = "Rise onto your toes";
              } else {
                fb = "Keep rising — push through the balls of your feet";
              }

              // Left/right heel symmetry check
              if (rAnkle && lAnkle && rHeel && lHeel) {
                const rHeelLift = rAnkle.y - rHeel.y;
                const lHeelLift = lAnkle.y - lHeel.y;
                const liftDiff = Math.abs(rHeelLift - lHeelLift);
                if (liftDiff > 0.02 && canCountError) {
                  status = "warning";
                  fb = "Push evenly through both feet";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Uneven push-off — push evenly through both feet");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "plank") {
              // Plank: timed hold — shoulder-hip-ankle body line, averaged both sides
              const rShoulder = landmarks[12], rHip = landmarks[24], rAnkle = landmarks[28];
              const lShoulder = landmarks[11], lHip = landmarks[23], lAnkle = landmarks[27];

              if (rShoulder && rHip && rAnkle) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rAnkle.x, y: rAnkle.y }
                );
                angleArcPoints = { a: { x: mx(rShoulder.x), y: my(rShoulder.y) }, b: { x: mx(rHip.x), y: my(rHip.y) }, c: { x: mx(rAnkle.x), y: my(rAnkle.y) } };
              }
              if (lShoulder && lHip && lAnkle) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lAnkle.x, y: lAnkle.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa >= 160) {
                // Good line — accumulate hold time
                holdSecondsRef.current += deltaSec;
                fb = "Solid line — keep breathing";
              } else {
                // Bad line — is it a sag (hips below the line) or a pike (hips above)?
                let sagging = true;
                if (rShoulder && rHip && rAnkle && lShoulder && lHip && lAnkle) {
                  const hipMidY = (rHip.y + lHip.y) / 2;
                  const lineMidY =
                    ((rShoulder.y + lShoulder.y) / 2 + (rAnkle.y + lAnkle.y) / 2) / 2;
                  sagging = hipMidY > lineMidY;
                }
                status = "warning";
                fb = sagging ? "Hips sagging — lift them" : "Hips too high — flatten out";
                if (canCountError) {
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push(
                    sagging ? "Plank hips sagging — lift them" : "Plank hips too high — flatten out"
                  );
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "jumping-jack") {
              // Jumping jack: hip-shoulder-wrist angle (arm swing) + ankle spread
              const rHip = landmarks[24], rShoulder = landmarks[12], rWrist = landmarks[16];
              const lHip = landmarks[23], lShoulder = landmarks[11], lWrist = landmarks[15];

              if (rHip && rShoulder && rWrist) {
                rightAngle = calculateAngle(
                  { x: rHip.x, y: rHip.y }, { x: rShoulder.x, y: rShoulder.y }, { x: rWrist.x, y: rWrist.y }
                );
                angleArcPoints = { a: { x: mx(rHip.x), y: my(rHip.y) }, b: { x: mx(rShoulder.x), y: my(rShoulder.y) }, c: { x: mx(rWrist.x), y: my(rWrist.y) } };
              }
              if (lHip && lShoulder && lWrist) {
                leftAngle = calculateAngle(
                  { x: lHip.x, y: lHip.y }, { x: lShoulder.x, y: lShoulder.y }, { x: lWrist.x, y: lWrist.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa > 150 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa < 40 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
              }

              if (sa > 150) {
                fb = "Arms overhead — jump feet together";
              } else if (sa < 40) {
                fb = "Ready — jump feet apart, arms up";
              } else {
                fb = "Keep going — full arm swing";
              }

              // Leg spread check: ankles should spread wide when arms are up
              const rAnkle = landmarks[28], lAnkle = landmarks[27];
              if (rHip && lHip && rAnkle && lAnkle && sa > 130) {
                const hipWidth = Math.abs(rHip.x - lHip.x);
                const ankleWidth = Math.abs(rAnkle.x - lAnkle.x);
                if (hipWidth > 0 && ankleWidth < hipWidth * 1.3 && canCountError) {
                  status = "warning";
                  fb = "Jump feet wider apart";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Feet not spreading wide enough on jumping jacks");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "mountain-climber") {
              // Mountain climber: shoulder-hip-knee angle, alternating knee drive from plank
              const rShoulder = landmarks[12], rHip = landmarks[24], rKnee = landmarks[26];
              const lShoulder = landmarks[11], lHip = landmarks[23], lKnee = landmarks[25];

              if (rShoulder && rHip && rKnee) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }
                );
              }
              if (lShoulder && lHip && lKnee) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }
                );
              }

              const drivingIsRight = rightAngle > 0 && (leftAngle === 0 || rightAngle <= leftAngle);
              const drivingAngle = drivingIsRight ? rightAngle : leftAngle;
              const dKnee = drivingIsRight ? rKnee : lKnee;
              const dHip = drivingIsRight ? rHip : lHip;
              const dShoulder = drivingIsRight ? rShoulder : lShoulder;
              if (dKnee && dHip && dShoulder && drivingAngle > 0) {
                angleArcPoints = { a: { x: mx(dShoulder.x), y: my(dShoulder.y) }, b: { x: mx(dHip.x), y: my(dHip.y) }, c: { x: mx(dKnee.x), y: my(dKnee.y) } };
              }

              angle = drivingAngle || rightAngle || leftAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 95 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 150 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
              }

              if (sa < 95) {
                fb = "Knee driven in — switch legs fast";
              } else if (sa > 150) {
                fb = "Drive a knee toward your chest";
              } else {
                fb = "Keep the pace up";
              }

              // Body line check — hips shouldn't ride up out of the plank
              const rAnkle2 = landmarks[28], lAnkle2 = landmarks[27];
              if (rShoulder && rHip && rAnkle2 && lShoulder && lHip && lAnkle2) {
                const rBody = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rAnkle2.x, y: rAnkle2.y }
                );
                const lBody = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lAnkle2.x, y: lAnkle2.y }
                );
                const bodyLine = (rBody + lBody) / 2;
                if (bodyLine < 155 && canCountError) {
                  status = "warning";
                  fb = "Hips rising — keep a flat plank line";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Hips rising during mountain climbers — keep a flat plank line");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "high-knees") {
              // High knees: shoulder-hip-knee angle standing, alternating knee drive
              const rShoulder = landmarks[12], rHip = landmarks[24], rKnee = landmarks[26];
              const lShoulder = landmarks[11], lHip = landmarks[23], lKnee = landmarks[25];

              if (rShoulder && rHip && rKnee) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }
                );
              }
              if (lShoulder && lHip && lKnee) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }
                );
              }

              const drivingIsRight = rightAngle > 0 && (leftAngle === 0 || rightAngle <= leftAngle);
              const drivingAngle = drivingIsRight ? rightAngle : leftAngle;
              const dKnee = drivingIsRight ? rKnee : lKnee;
              const dHip = drivingIsRight ? rHip : lHip;
              const dShoulder = drivingIsRight ? rShoulder : lShoulder;
              if (dKnee && dHip && dShoulder && drivingAngle > 0) {
                angleArcPoints = { a: { x: mx(dShoulder.x), y: my(dShoulder.y) }, b: { x: mx(dHip.x), y: my(dHip.y) }, c: { x: mx(dKnee.x), y: my(dKnee.y) } };
              }

              angle = drivingAngle || rightAngle || leftAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 100 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 155 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
              }

              if (sa < 100) {
                fb = "Knee to hip height — great!";
              } else if (sa > 155) {
                fb = "Drive that knee up";
              } else {
                fb = "Higher — knee to hip level";
              }

              // Torso upright check
              const lEar = landmarks[7], rEar = landmarks[8];
              if (lEar && rEar && lHip && rHip) {
                const hipMidX = (lHip.x + rHip.x) / 2;
                const earMidX = (lEar.x + rEar.x) / 2;
                const hipMidY = (lHip.y + rHip.y) / 2;
                const earMidY = (lEar.y + rEar.y) / 2;
                const leanDeg = Math.abs(Math.atan2(earMidX - hipMidX, earMidY - hipMidY) * 180 / Math.PI);
                if (leanDeg > 15 && canCountError) {
                  status = "warning";
                  fb = "Stay upright — don't lean back";
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Leaning back during high knees — stay upright");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "sit-up") {
              // Sit-up: shoulder-hip-knee torso angle, lying to seated
              const rShoulder = landmarks[12], rHip = landmarks[24], rKnee = landmarks[26];
              const lShoulder = landmarks[11], lHip = landmarks[23], lKnee = landmarks[25];

              if (rShoulder && rHip && rKnee) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }
                );
                angleArcPoints = { a: { x: mx(rShoulder.x), y: my(rShoulder.y) }, b: { x: mx(rHip.x), y: my(rHip.y) }, c: { x: mx(rKnee.x), y: my(rKnee.y) } };
              }
              if (lShoulder && lHip && lKnee) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa < 90 && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (sa > 150 && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                repsRef.current += 1;
              }

              if (sa > 150) {
                fb = "Lying back — curl up";
              } else if (sa <= 90) {
                fb = "Great crunch — control the descent";
              } else {
                fb = "Keep curling up toward your knees";
              }

            } else if (exerciseId === "wall-sit") {
              // Wall sit: timed hold at ~90° knee bend
              const rHip = landmarks[24], rKnee = landmarks[26], rAnkle = landmarks[28];
              const lHip = landmarks[23], lKnee = landmarks[25], lAnkle = landmarks[27];

              if (rHip && rKnee && rAnkle) {
                rightAngle = calculateAngle(
                  { x: rHip.x, y: rHip.y }, { x: rKnee.x, y: rKnee.y }, { x: rAnkle.x, y: rAnkle.y }
                );
                angleArcPoints = { a: { x: mx(rHip.x), y: my(rHip.y) }, b: { x: mx(rKnee.x), y: my(rKnee.y) }, c: { x: mx(rAnkle.x), y: my(rAnkle.y) } };
              }
              if (lHip && lKnee && lAnkle) {
                leftAngle = calculateAngle(
                  { x: lHip.x, y: lHip.y }, { x: lKnee.x, y: lKnee.y }, { x: lAnkle.x, y: lAnkle.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa >= 75 && sa <= 105) {
                holdSecondsRef.current += deltaSec;
                fb = "Thighs parallel — hold it";
              } else if (sa > 105) {
                status = "warning";
                fb = "Sink lower — thighs to parallel";
                if (canCountError) {
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Wall sit too high — sink to thighs parallel");
                  lastErrorFrameRef.current = frame;
                }
              } else {
                status = "warning";
                fb = "Too low — rise slightly";
                if (canCountError) {
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Wall sit too low");
                  lastErrorFrameRef.current = frame;
                }
              }

            } else if (exerciseId === "side-plank") {
              // Side plank: timed hold — shoulder-hip-ankle body line
              const rShoulder = landmarks[12], rHip = landmarks[24], rAnkle = landmarks[28];
              const lShoulder = landmarks[11], lHip = landmarks[23], lAnkle = landmarks[27];

              if (rShoulder && rHip && rAnkle) {
                rightAngle = calculateAngle(
                  { x: rShoulder.x, y: rShoulder.y }, { x: rHip.x, y: rHip.y }, { x: rAnkle.x, y: rAnkle.y }
                );
                angleArcPoints = { a: { x: mx(rShoulder.x), y: my(rShoulder.y) }, b: { x: mx(rHip.x), y: my(rHip.y) }, c: { x: mx(rAnkle.x), y: my(rAnkle.y) } };
              }
              if (lShoulder && lHip && lAnkle) {
                leftAngle = calculateAngle(
                  { x: lShoulder.x, y: lShoulder.y }, { x: lHip.x, y: lHip.y }, { x: lAnkle.x, y: lAnkle.y }
                );
              }

              angle = (rightAngle + leftAngle) / 2 || rightAngle;
              smoothedAngleRef.current = ema(smoothedAngleRef.current, angle);
              const sa = smoothedAngleRef.current;

              if (sa >= 160) {
                holdSecondsRef.current += deltaSec;
                fb = "Straight line — hold strong";
              } else {
                status = "warning";
                fb = "Hips sagging — lift them in line";
                if (canCountError) {
                  errorsRef.current += 1;
                  errorTimestampsRef.current.push(elapsedRef.current);
                  errorMessagesRef.current.push("Side plank hips sagging — lift them in line");
                  lastErrorFrameRef.current = frame;
                }
              }
            }

            // Draw angle arc for the primary joint being tracked
            if (angleArcPoints && smoothedAngleRef.current > 0) {
              drawAngleArc(
                ctx,
                angleArcPoints.a,
                angleArcPoints.b,
                angleArcPoints.c,
                smoothedAngleRef.current,
                formStatus === "error" ? "hsl(0, 72%, 60%)" :
                formStatus === "warning" ? "hsl(43, 95%, 52%)" :
                "hsl(174, 90%, 55%)"
              );
            }

            // Store bilateral angles
            if (leftAngle > 0) leftAnglesRef.current.push(leftAngle);
            if (rightAngle > 0) rightAnglesRef.current.push(rightAngle);

            // Compute bilateral L/R balance difference (rolling 10-angle average)
            let asymmetry = 0;
            if (leftAnglesRef.current.length >= 5 && rightAnglesRef.current.length >= 5) {
              const lAvg =
                leftAnglesRef.current.slice(-10).reduce((a, b) => a + b, 0) /
                Math.min(leftAnglesRef.current.length, 10);
              const rAvg =
                rightAnglesRef.current.slice(-10).reduce((a, b) => a + b, 0) /
                Math.min(rightAnglesRef.current.length, 10);
              const denom = Math.max(lAvg, rAvg);
              asymmetry = denom > 0 ? Math.round((Math.abs(lAvg - rAvg) / denom) * 100) : 0;
            }

            // Fatigue detection
            anglesRef.current.push(angle);
            if (frame - lastFatigueCheckRef.current > 60) {
              lastFatigueCheckRef.current = frame;
              if (detectFatigue(anglesRef.current)) {
                fatigueEventsRef.current += 1;
                setFatigueAlert(true);
                setTimeout(() => setFatigueAlert(false), 4000);
              }
            }

            // Update live stats periodically
            if (frame % 10 === 0) {
              setLiveStats({
                reps: timedHoldExercises.has(exerciseId ?? "") ? Math.floor(holdSecondsRef.current) : repsRef.current,
                errors: errorsRef.current,
                asymmetry,
              });
            }

            setCurrentAngle(Math.round(smoothedAngleRef.current));
            setFormStatus(status);
            if (fb) setFeedback(fb);
          }

          animFrameRef.current = requestAnimationFrame(detect);
        }

        detect();
      } catch (err) {
        console.error("Failed to init camera/pose:", err);
        setLoading(false);
      }
    }

    init();

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      poseLandmarkerRef.current?.close();
    };
  }, [exerciseId]);

  const endSession = useCallback(() => {
    setSessionActive(false);
    cancelAnimationFrame(animFrameRef.current);
    const stream = videoRef.current?.srcObject as MediaStream;
    stream?.getTracks().forEach((t) => t.stop());

    const allAngles = anglesRef.current;
    const maxAngle = allAngles.length ? Math.round(Math.max(...allAngles)) : 0;
    const avgAngle = allAngles.length
      ? Math.round(allAngles.reduce((a, b) => a + b, 0) / allAngles.length)
      : 0;

    let asymmetryIndex = 0;
    if (leftAnglesRef.current.length >= 5 && rightAnglesRef.current.length >= 5) {
      const lAvg = leftAnglesRef.current.reduce((a, b) => a + b, 0) / leftAnglesRef.current.length;
      const rAvg = rightAnglesRef.current.reduce((a, b) => a + b, 0) / rightAnglesRef.current.length;
      const denom = Math.max(lAvg, rAvg);
      asymmetryIndex = denom > 0 ? parseFloat(((Math.abs(lAvg - rAvg) / denom) * 100).toFixed(1)) : 0;
    }

    const reps = timedHoldExercises.has(exerciseId ?? "") ? Math.floor(holdSecondsRef.current) : repsRef.current;
    const errors = errorsRef.current;
    const activeFrames = allAngles.filter((a) => a > 10).length;
    const qualityPct =
      activeFrames > 0
        ? Math.max(0, Math.round(((activeFrames - errors * 15) / activeFrames) * 100))
        : 100;

    const sessionPayload = {
      exerciseId,
      exercise: exercise?.name,
      reps,
      errors,
      maxAngle,
      avgAngle,
      duration: elapsedRef.current,
      asymmetryIndex,
      fatigueEvents: fatigueEventsRef.current,
      qualityPct: Math.min(100, Math.max(0, qualityPct)),
      angleHistory: allAngles,
      errorTimestamps: errorTimestampsRef.current,
      errorMessages: errorMessagesRef.current,
      recordingUrl: null as string | null,
      recordingBlob: null as Blob | null,
    };

    const doNavigate = (blob: Blob | null) => {
      const url = blob ? URL.createObjectURL(blob) : null;
      navigate("/summary", { state: { ...sessionPayload, recordingUrl: url, recordingBlob: blob } });
    };

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType });
        recordingUrlRef.current = URL.createObjectURL(blob);
        doNavigate(blob);
      };
      recorder.stop();
    } else {
      doNavigate(null);
    }
  }, [navigate, exercise, exerciseId]);

  if (!exercise) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Exercise not found</p>
      </div>
    );
  }

  const statusBorderColors = {
    good: "border-success/60",
    warning: "border-warning/60",
    error: "border-destructive/60",
  };

  return (
    <div className="min-h-screen bg-foreground relative overflow-hidden">
      <div className="relative w-full h-screen">
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover -scale-x-100 invisible"
          playsInline
          muted
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Loading overlay */}
        <AnimatePresence>
          {loading && (
            <motion.div
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 gradient-hero flex items-center justify-center z-20"
            >
              <div className="text-center">
                <div className="gradient-primary rounded-full p-4 mx-auto w-fit mb-4 animate-pulse-glow">
                  <Timer className="h-8 w-8 text-primary-foreground" />
                </div>
                <p className="text-primary-foreground font-display font-semibold text-lg">
                  Initialising AI Model…
                </p>
                <p className="text-muted-foreground text-sm mt-1">
                  Loading high-accuracy pose detection & rep tracking
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!loading && (
          <>
            {/* Top bar */}
            <div className="absolute top-0 left-0 right-0 z-10 p-4 flex items-center justify-between">
              <div className="glass-dark rounded-xl px-4 py-2">
                <p className="text-primary-foreground text-xs font-medium opacity-60">{exercise.name}</p>
                <p className="text-primary-foreground font-display font-bold text-lg">
                  {formatTime(elapsedTime)}
                </p>
              </div>

              {/* Balance badge */}
              {liveStats.asymmetry > 0 && (
                <div className="glass-dark rounded-xl px-3 py-2 text-center">
                  <p className="text-primary-foreground/50 text-xs">Balance</p>
                  <p className={`font-display font-bold text-base ${liveStats.asymmetry < 10 ? "text-success" : liveStats.asymmetry < 20 ? "text-warning" : "text-destructive"}`}>
                    {liveStats.asymmetry}% L/R
                  </p>
                </div>
              )}

              <Button
                variant="destructive"
                size="sm"
                onClick={endSession}
                className="rounded-xl"
              >
                <Square className="h-4 w-4 mr-1" />
                End
              </Button>
            </div>

            {/* Fatigue alert */}
            <AnimatePresence>
              {fatigueAlert && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="absolute top-20 left-4 right-4 z-20"
                >
                  <div className="glass-dark rounded-xl px-4 py-3 border border-warning/40 flex items-center gap-2">
                    <Activity className="h-4 w-4 text-warning shrink-0" />
                    <p className="text-warning text-sm font-medium">Fatigue detected — take a breather</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bottom HUD */}
            <div className="absolute bottom-0 left-0 right-0 z-10 p-4">
              {/* Feedback banner */}
              <AnimatePresence mode="wait">
                {feedback && (
                  <motion.div
                    key={feedback}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`glass-dark rounded-xl px-4 py-3 mb-3 flex items-center gap-2 border ${statusBorderColors[formStatus]}`}
                  >
                    {formStatus === "error" ? (
                      <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
                    ) : formStatus === "good" ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
                    )}
                    <span
                      className={`font-medium text-sm ${
                        formStatus === "error"
                          ? "text-destructive"
                          : formStatus === "warning"
                          ? "text-warning"
                          : "text-success"
                      }`}
                    >
                      {feedback}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Stats cards */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  {
                    label: isPlank ? "Hold" : "Reps",
                    value: isPlank ? formatTime(liveStats.reps) : liveStats.reps,
                    highlight: true,
                  },
                  { label: "Angle", value: `${currentAngle}°` },
                  {
                    label: "Status",
                    value: formStatus === "good" ? "✓" : formStatus === "warning" ? "~" : "✗",
                    isStatus: true,
                    status: formStatus,
                  },
                  {
                    label: "Form",
                    value: liveStats.errors,
                    isError: liveStats.errors > 0,
                  },
                ].map((stat) => (
                  <div key={stat.label} className="glass-dark rounded-xl px-3 py-3 text-center">
                    <p className="text-primary-foreground/50 text-xs font-medium">{stat.label}</p>
                    <p
                      className={`font-display font-bold text-xl ${
                        stat.isError && liveStats.errors > 0
                          ? "text-destructive"
                          : (stat as any).isStatus
                          ? (stat as any).status === "good"
                            ? "text-success"
                            : (stat as any).status === "warning"
                            ? "text-warning"
                            : "text-destructive"
                          : stat.highlight
                          ? "text-primary"
                          : "text-primary-foreground"
                      }`}
                    >
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
