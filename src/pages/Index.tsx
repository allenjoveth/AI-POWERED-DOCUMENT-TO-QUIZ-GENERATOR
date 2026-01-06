import React, { useState } from 'react';
import QuizGenerator, { Question } from '@/components/QuizGenerator';
import QuizTaking from '@/components/QuizTaking';

type AppState = 'generator' | 'taking';

const Index = () => {
  const [appState, setAppState] = useState<AppState>('generator');
  const [quizQuestions, setQuizQuestions] = useState<Question[]>([]);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const handleQuizGenerated = (questions: Question[]) => {
    setIsTransitioning(true);
    setTimeout(() => {
      setQuizQuestions(questions);
      setAppState('taking');
      setIsTransitioning(false);
    }, 400);
  };

  const handleRestart = () => {
    setIsTransitioning(true);
    setTimeout(() => {
      setQuizQuestions([]);
      setAppState('generator');
      setIsTransitioning(false);
    }, 400);
  };

  return (
    <div className="min-h-screen overflow-hidden">
      {appState === 'generator' && (
        <div className={`transition-all duration-500 ${
          isTransitioning ? 'opacity-0 -translate-x-full' : 'opacity-100 translate-x-0'
        }`}>
          <QuizGenerator onQuizGenerated={handleQuizGenerated} />
        </div>
      )}
      
      {appState === 'taking' && (
        <div className={`transition-all duration-500 ${
          isTransitioning ? 'opacity-0 translate-x-full' : 'opacity-100 translate-x-0'
        }`}>
          <QuizTaking 
            questions={quizQuestions} 
            onRestart={handleRestart}
          />
        </div>
      )}
    </div>
  );
};

export default Index;
