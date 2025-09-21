
import React, { useState, useRef, useCallback } from 'react';
import PixelButton from './PixelButton';

interface StartScreenProps {
  onStartDefault: () => void;
  onGenerateAndStart: (file: File) => void;
  isLoading: boolean;
  error: string | null;
}

const StartScreen: React.FC<StartScreenProps> = ({ onStartDefault, onGenerateAndStart, isLoading, error }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleGenerateClick = useCallback(() => {
    if (selectedFile) {
      onGenerateAndStart(selectedFile);
    }
  }, [selectedFile, onGenerateAndStart]);
  
  const handleUploadClick = () => {
      fileInputRef.current?.click();
  };

  return (
    <div className="bg-[#302c4f] border-4 border-black p-8 flex flex-col items-center justify-center text-center max-w-2xl">
      <h1 className="text-4xl text-[#ffc845] mb-4">HejGO!</h1>
      <h2 className="text-xl text-[#9addff] mb-8">An AI-Powered Adventure</h2>
      
      <p className="mb-8 leading-relaxed">
        Learn any topic by turning a PDF into a fun, retro-style game! Or, try our default 'Java Basics' adventure.
      </p>

      {isLoading ? (
        <div className="flex flex-col items-center">
          <div className="w-8 h-8 border-4 border-dashed rounded-full animate-spin border-white mb-4"></div>
          <p className="text-[#ffc845]">Generating your adventure with Gemini...</p>
          <p className="text-sm mt-2">This may take a moment.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 w-full items-center">
          <PixelButton onClick={onStartDefault} className="w-full max-w-sm">
            Start with Java Basics
          </PixelButton>

          <div className="text-center w-full max-w-sm">
             <p className="mb-2">Or create your own:</p>
             <input
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                className="hidden"
                ref={fileInputRef}
            />
            <button
                onClick={handleUploadClick}
                className="w-full p-3 border-2 border-dashed border-gray-400 hover:border-white text-gray-300 hover:text-white transition-colors"
            >
                {selectedFile ? `Selected: ${selectedFile.name}` : 'Choose PDF File'}
            </button>
          </div>

          <PixelButton onClick={handleGenerateClick} disabled={!selectedFile} className="w-full max-w-sm">
            Generate & Start
          </PixelButton>

          {error && <p className="text-red-400 mt-4 text-sm">Error: {error}</p>}
        </div>
      )}
    </div>
  );
};

export default StartScreen;
