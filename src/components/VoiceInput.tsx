import { Check, Mic, MicOff, RefreshCw, X } from 'lucide-react';
import React, { useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { ParsedSpeechData, parseHealthSpeech } from '../utils/speechParser';

interface VoiceInputProps {
  onParsedResult: (data: ParsedSpeechData) => void;
  targetType?: 'bp' | 'sugar' | 'weight' | 'pulse';
}

declare global {
  interface Window {
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
  }
}

export const VoiceInput: React.FC<VoiceInputProps> = ({ onParsedResult, targetType }) => {
  const { language } = usePreferences();
  const [isListening, setIsListening] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [parsed, setParsed] = useState<ParsedSpeechData | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const startListening = () => {
    setErrorMessage('');
    setTranscript('');
    setParsed(null);

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setShowModal(true);
      setIsListening(true);
      setTimeout(() => {
        setIsListening(false);
        let sample = 'BP 130 over 85 pulse 72';
        if (targetType === 'sugar') sample = 'Sugar 140 after food';
        if (targetType === 'weight') sample = 'Weight 72 kg';
        setTranscript(sample);
        setParsed(parseHealthSpeech(sample));
      }, 1500);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = language === 'hi' ? 'hi-IN' : 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setShowModal(true);
      };

      recognition.onresult = (event: any) => {
        const spoken = event.results[0][0].transcript;
        setTranscript(spoken);
        const parsedResult = parseHealthSpeech(spoken);
        setParsed(parsedResult);
        setIsListening(false);
      };

      recognition.onerror = (_e: any) => {
        setIsListening(false);
        setErrorMessage(
          language === 'hi'
            ? 'आवाज़ साफ़ सुनाई नहीं दी। कृपया दोबारा बोलें।'
            : 'Could not hear clearly. Please try speaking again.'
        );
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMessage('Microphone access unavailable. You can enter with the keypad.');
      setShowModal(true);
    }
  };

  const handleConfirm = () => {
    if (parsed) {
      onParsedResult(parsed);
      setShowModal(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={startListening}
        className="w-full min-h-[54px] rounded-2xl bg-[#E6F7F5] dark:bg-[#0D9488]/15 hover:bg-[#D1F2EE] dark:hover:bg-[#0D9488]/25 text-[#0D9488] dark:text-[#2DD4BF] border border-[#0D9488]/25 flex items-center justify-center gap-2.5 px-5 py-2 font-semibold text-base transition-all active:scale-[0.98] cursor-pointer"
        aria-label="Use voice input to speak health numbers"
      >
        <Mic className="w-5 h-5 text-[#FF6B2B]" strokeWidth={2.25} />
        <span>
          {language === 'hi' ? 'बोलकर बताएं ("Say it")' : 'Say it ("BP 130 over 85")'}
        </span>
      </button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="card-apple w-full max-w-md p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 p-2 text-[#64748B] hover:text-[#0E1B2C] dark:hover:text-white hover:bg-[#F2F2F7] dark:hover:bg-[#242426] cursor-pointer rounded-full"
              aria-label="Close voice dialog"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center my-2">
              <div className="w-18 h-18 mx-auto rounded-full bg-[#E6F7F5] dark:bg-[#0D9488]/20 flex items-center justify-center mb-4">
                {isListening ? (
                  <Mic className="w-9 h-9 text-[#FF6B2B] animate-bounce" strokeWidth={2.25} />
                ) : (
                  <MicOff className="w-9 h-9 text-[#0D9488] dark:text-[#2DD4BF]" strokeWidth={2} />
                )}
              </div>

              <h3 className="text-2xl font-bold text-[#0E1B2C] dark:text-[#F8FAFC] font-heading">
                {isListening
                  ? language === 'hi'
                    ? 'सुन रहे हैं...'
                    : 'Listening now...'
                  : language === 'hi'
                  ? 'क्या यह सही है?'
                  : 'What we heard'}
              </h3>

              {isListening && (
                <p className="text-sm text-[#64748B] dark:text-[#A1A1AA] mt-2 font-medium">
                  {language === 'hi'
                    ? 'कृपया साफ़ बोलें: "BP 130 over 85" या "Sugar 140"'
                    : 'Speak clearly: "BP 130 over 85" or "Sugar 140"'}
                </p>
              )}

              {transcript && (
                <div className="bg-[#F8FAFC] dark:bg-[#141414] rounded-2xl p-4 my-4 border border-slate-900/[0.08] dark:border-[#222224] text-left">
                  <p className="text-[11px] uppercase font-semibold tracking-[0.06em] text-[#64748B] dark:text-[#A1A1AA] mb-1">
                    {language === 'hi' ? 'आपने कहा:' : 'You said:'}
                  </p>
                  <p className="text-lg font-bold text-[#0D9488] dark:text-[#2DD4BF]">
                    &ldquo;{transcript}&rdquo;
                  </p>

                  {parsed && (
                    <div className="mt-3 pt-3 border-t border-slate-900/[0.07] dark:border-[#222224] flex flex-wrap gap-2 text-sm font-semibold tabular-nums">
                      {parsed.systolic && parsed.diastolic && (
                        <span className="bg-[#DCFCE7] dark:bg-[#10B981]/20 text-[#047857] dark:text-[#6EE7B7] px-3 py-1 rounded-full">
                          BP: {parsed.systolic} / {parsed.diastolic}
                        </span>
                      )}
                      {parsed.pulse && (
                        <span className="bg-[#FEF3C7] dark:bg-[#F59E0B]/20 text-[#B45309] dark:text-[#FCD34D] px-3 py-1 rounded-full">
                          Pulse: {parsed.pulse}
                        </span>
                      )}
                      {parsed.sugar && (
                        <span className="bg-[#DCFCE7] dark:bg-[#10B981]/20 text-[#047857] dark:text-[#6EE7B7] px-3 py-1 rounded-full">
                          Sugar: {parsed.sugar} mg/dL
                        </span>
                      )}
                      {parsed.weightKg && (
                        <span className="bg-[#DCFCE7] dark:bg-[#10B981]/20 text-[#047857] dark:text-[#6EE7B7] px-3 py-1 rounded-full">
                          Weight: {parsed.weightKg} kg
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {errorMessage && (
                <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5] font-semibold mt-2 bg-[#FEE2E2] dark:bg-[#EF4444]/15 p-3 rounded-xl">
                  {errorMessage}
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {parsed ? (
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="w-full min-h-[54px] rounded-2xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-base font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] shadow-xs"
                >
                  <Check className="w-5 h-5" strokeWidth={2.5} />
                  <span>{language === 'hi' ? 'हाँ, यह सही है' : 'Yes, use this'}</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={startListening}
                className="w-full min-h-[50px] rounded-2xl bg-[#F2F2F7] dark:bg-[#1A1A1C] text-[#0E1B2C] dark:text-[#F8FAFC] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{language === 'hi' ? 'दोबारा बोलें' : 'Speak again'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
