import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import {
  Easing,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { CaptureResult } from '@/components/capture/capture-result-card';
import { Listening, SayDenied, SayFirstTime } from '@/components/capture/listening';
import {
  CaptureAdded,
  CaptureFailed,
  CaptureReading,
} from '@/components/capture/scan-stages';
import { useCaptureFlow } from '@/components/capture/use-capture-flow';
import { isE2eBuild } from '@/lib/app-variant';
import { tid } from '@/lib/test-ids';
import { askForPermission } from '@/lib/permissions/ask-for-permission';
import {
  buildSpeechRecognitionOptions,
  getTranscriptFromResult,
  joinSpeech,
  MICROPHONE,
  micLevel,
} from '@/lib/speech/speech-recognition';

type Mic = 'starting' | 'listening' | 'denied';

const LEVEL_EASE = { duration: 100, easing: Easing.bezier(0.23, 1, 0.32, 1) };

function stopListening() {
  try {
    ExpoSpeechRecognitionModule.stop();
  } catch {
    // Already stopped.
  }
}

/**
 * Say it: on-device speech becomes text, Moni reads it, and the check page
 * approves it straight to the ledger (V2A-CaptureSay, Heard, Denied).
 */
export default function SayScreen() {
  const flow = useCaptureFlow('voice');
  const { stage, read, dispatch } = flow;
  const [mic, setMic] = useState<Mic>('starting');
  const [started, setStarted] = useState(!flow.guided);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const committed = useRef('');
  const restarting = useRef(false);
  const reduceMotion = useReducedMotion();
  const level = useSharedValue(0);

  const listen = useCallback(async (live: () => boolean, explained = false) => {
    const access = await askForPermission(MICROPHONE, { explained });
    if (!live()) return;
    if (access !== 'granted') {
      setMic('denied');
      return;
    }
    committed.current = '';
    setTranscript('');
    setSeconds(0);
    setMic('listening');
    ExpoSpeechRecognitionModule.start(buildSpeechRecognitionOptions());
  }, []);

  useEffect(() => {
    if (stage.name !== 'capture' || !started) return;
    let live = true;
    void listen(() => live);
    return () => {
      live = false;
      stopListening();
    };
  }, [listen, stage.name, started]);

  useEffect(() => {
    if (stage.name !== 'capture' || mic !== 'listening') return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [mic, stage.name]);

  useSpeechRecognitionEvent('volumechange', (event) => {
    if (reduceMotion) return;
    level.set(withTiming(micLevel(event.value), LEVEL_EASE));
  });

  useSpeechRecognitionEvent('end', () => {
    if (!restarting.current) return;
    restarting.current = false;
    ExpoSpeechRecognitionModule.start(buildSpeechRecognitionOptions());
  });

  useSpeechRecognitionEvent('result', (event) => {
    if (restarting.current) return;
    const text = getTranscriptFromResult(event);
    if (!text) return;
    const joined = joinSpeech(committed.current, text);
    if (event.isFinal) committed.current = joined;
    setTranscript(joined);
  });

  const startOver = () => {
    restarting.current = true;
    try {
      ExpoSpeechRecognitionModule.abort();
    } catch {
      restarting.current = false;
      ExpoSpeechRecognitionModule.start(buildSpeechRecognitionOptions());
    }
    committed.current = '';
    setTranscript('');
    setSeconds(0);
    level.set(0);
  };

  const done = () => {
    stopListening();
    void read({ source: 'voice', text: transcript.trim() });
  };

  const again = () => {
    setMic('starting');
    flow.captureAgain();
  };

  switch (stage.name) {
    case 'capture':
      if (!started) return <SayFirstTime onStart={() => setStarted(true)} />;
      return mic === 'denied' ? (
        <SayDenied onTurnOn={() => void listen(() => true, true)} />
      ) : (
        <View className="flex-1">
          <Listening
            seconds={seconds}
            transcript={transcript}
            level={level}
            onDone={done}
            onStartOver={startOver}
            live={mic === 'listening'}
            hint={!flow.guided}
          />
          {isE2eBuild() ? (
            <TextInput
              testID={tid('capture', 'e2e-speech')}
              accessibilityLabel="Speech for tests"
              className="absolute right-5 top-16 h-10 w-28 rounded-field bg-sand px-2 text-[12px] text-foreground"
              onChangeText={(text) => {
                committed.current = text;
                setTranscript(text);
              }}
            />
          ) : null}
        </View>
      );
    case 'reading':
      return <CaptureReading quote={stage.quote} />;
    case 'result':
      return (
        <CaptureResult
          quote={stage.quote}
          draft={stage.draft}
          here={flow.here}
          onEdit={(patch) => dispatch({ type: 'edit', patch })}
          again={{ label: 'Say again', icon: 'refresh', onPress: again }}
          onApprove={() => void flow.approve()}
          approving={flow.approving}
        />
      );
    case 'approved':
      return flow.added ? (
        <CaptureAdded
          categoryName={flow.categoryName}
          another={{ label: 'Say another', onPress: again }}
        />
      ) : null;
    case 'failed':
      return (
        <CaptureFailed
          quote={stage.quote}
          failure={stage.failure}
          title="Say it"
          onRetry={again}
          onKeep={flow.guided ? undefined : flow.keep}
          onTypeIt={flow.typeInstead}
        />
      );
  }
}
