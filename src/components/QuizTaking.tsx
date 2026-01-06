import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowRight, 
  ArrowLeft, 
  Lightbulb, 
  CheckCircle, 
  XCircle, 
  RotateCcw,
  Trophy,
  Brain,
  Clock
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Question } from './QuizGenerator';
import { cn } from '@/lib/utils';
import { playTapSound, playSuccessSound, playFailureSound, playCompletionSound } from '@/utils/soundEffects';

interface QuizTakingProps {
  questions: Question[];
  onRestart: () => void;
}

interface UserAnswer {
  questionIndex: number;
  selectedAnswer: number;
  isCorrect: boolean;
  usedHint: boolean;
}

const QuizTaking: React.FC<QuizTakingProps> = ({ questions, onRestart }) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [credits, setCredits] = useState(10);
  const [isQuizComplete, setIsQuizComplete] = useState(false);
  const [usedHints, setUsedHints] = useState<Set<number>>(new Set());
  
  // Answer feedback state (for bottom right corner display)
  const [answerFeedback, setAnswerFeedback] = useState<{
    show: boolean;
    isCorrect: boolean;
    message: string;
    correctAnswer?: string;
  } | null>(null);
  
  // Hint display state (for center-right corner)
  const [showHint, setShowHint] = useState<boolean>(false);
  const [currentHint, setCurrentHint] = useState<string>('');

  // Animation states for transitions
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [questionKey, setQuestionKey] = useState(0); // Key for forcing re-render on question change

  // Timer state management
  const SECONDS_PER_QUESTION = 30; // Time limit per question in seconds
  const timeLimit = questions.length * SECONDS_PER_QUESTION; // Total time limit in seconds
  const [timeRemaining, setTimeRemaining] = useState<number>(timeLimit); // Time remaining in seconds
  const [totalTimeTaken, setTotalTimeTaken] = useState<number>(0); // Total time taken in seconds
  const [wasTimeUp, setWasTimeUp] = useState<boolean>(false); // Track if quiz ended due to time
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now()); // Track when quiz started

  const currentQuestion = questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === questions.length - 1;
  const hasAnswered = userAnswers.find(a => a.questionIndex === currentQuestionIndex);
  const canUseHint = credits >= 2 && !usedHints.has(currentQuestionIndex);

  // Format time as MM:SS
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Calculate time progress percentage (for progress bar)
  const timeProgress = ((timeLimit - timeRemaining) / timeLimit) * 100;

  // Function to submit quiz (used for both manual and auto-submit)
  const submitQuiz = (isTimeUp: boolean = false) => {
    if (isQuizComplete) return; // Prevent multiple submissions

    // Stop the timer
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // Calculate total time taken
    const timeTaken = timeLimit - timeRemaining;
    setTotalTimeTaken(timeTaken);
    setWasTimeUp(isTimeUp);
    
    // Play completion sound
    playCompletionSound();
    
    // Add transition before showing results
    setIsTransitioning(true);
    setTimeout(() => {
      setIsQuizComplete(true);
      setIsTransitioning(false);
    }, 400);

    if (isTimeUp) {
      toast({
        title: "Time's up!",
        description: "Quiz submitted automatically.",
        variant: "destructive",
      });
    }
  };

  // Timer effect - starts when quiz starts, stops on quiz complete
  useEffect(() => {
    // Only start timer if quiz is not complete
    if (isQuizComplete) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Start the timer
    startTimeRef.current = Date.now();
    intervalRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          // Time's up - stop timer and mark for auto-submit
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          // Use setTimeout to avoid state update during render
          setTimeout(() => {
            const timeTaken = timeLimit - 0;
            setTotalTimeTaken(timeTaken);
            setWasTimeUp(true);
            setIsQuizComplete(true);
            toast({
              title: "Time's up!",
              description: "Quiz submitted automatically.",
              variant: "destructive",
            });
          }, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000); // Update every second

    // Cleanup function to clear interval on unmount or when quiz completes
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isQuizComplete, timeLimit]); // Re-run when isQuizComplete or timeLimit changes

  const handleOptionSelect = (optionIndex: number) => {
    if (showAnswer) return;
    playTapSound(); // Play tap sound on option selection
    setSelectedOption(optionIndex);
  };

  const handleNextQuestion = () => {
    if (selectedOption === null && !hasAnswered) return;

    // Record answer if not already answered
    if (!hasAnswered && selectedOption !== null) {
      const isCorrect = selectedOption === currentQuestion.correctAnswerIndex;
      const newAnswer: UserAnswer = {
        questionIndex: currentQuestionIndex,
        selectedAnswer: selectedOption,
        isCorrect,
        usedHint: usedHints.has(currentQuestionIndex),
      };

      setUserAnswers(prev => [...prev, newAnswer]);
      setShowAnswer(true);

      // Play sound based on answer
      if (isCorrect) {
        playSuccessSound(); // Play success sound
        setAnswerFeedback({
          show: true,
          isCorrect: true,
          message: "Correct! Well done!",
        });
      } else {
        playFailureSound(); // Play failure sound
        setAnswerFeedback({
          show: true,
          isCorrect: false,
          message: "Incorrect!",
          correctAnswer: currentQuestion.options[currentQuestion.correctAnswerIndex],
        });
      }

      // Auto-hide feedback after 3 seconds
      setTimeout(() => {
        setAnswerFeedback(null);
      }, 3000);

      // Auto-advance after showing answer with transition
      setTimeout(() => {
        if (isLastQuestion) {
          submitQuiz(false); // Manual submission
        } else {
          // Transition animation
          setIsTransitioning(true);
          setTimeout(() => {
            setCurrentQuestionIndex(prev => prev + 1);
            setQuestionKey(prev => prev + 1); // Force re-render
            setSelectedOption(null);
            setShowAnswer(false);
            setShowHint(false);
            setAnswerFeedback(null);
            setIsTransitioning(false);
          }, 300); // Transition duration
        }
      }, 2000);
    } else {
      // Just navigate if already answered
      if (isLastQuestion) {
        submitQuiz(false); // Manual submission
      } else {
        playTapSound(); // Play tap sound for navigation
        setIsTransitioning(true);
        setTimeout(() => {
          setCurrentQuestionIndex(prev => prev + 1);
          setQuestionKey(prev => prev + 1);
          setSelectedOption(null);
          setShowAnswer(false);
          setShowHint(false);
          setAnswerFeedback(null);
          setIsTransitioning(false);
        }, 300);
      }
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      playTapSound(); // Play tap sound
      setIsTransitioning(true);
      setTimeout(() => {
        setCurrentQuestionIndex(prev => prev - 1);
        setQuestionKey(prev => prev + 1);
        setSelectedOption(null);
        setShowAnswer(false);
        setShowHint(false);
        setAnswerFeedback(null);
        setIsTransitioning(false);
      }, 300);
    }
  };

  const handleUseHint = () => {
    if (!canUseHint) return;

    playTapSound(); // Play tap sound
    setCredits(prev => prev - 2);
    setUsedHints(prev => new Set([...prev, currentQuestionIndex]));

    // Show hint in center-right corner with animation
    setCurrentHint(currentQuestion.hint);
    setShowHint(true);

    // Auto-hide hint after 8 seconds
    setTimeout(() => {
      setShowHint(false);
    }, 8000);
  };

  const calculateScore = () => {
    const totalQuestions = questions.length;
    const correctAnswers = userAnswers.filter(a => a.isCorrect).length;
    const percentage = Math.round((correctAnswers / totalQuestions) * 100);
    return { correctAnswers, totalQuestions, percentage };
  };

  // Calculate knowledge feedback based on score and time
  const getKnowledgeFeedback = (percentage: number, timeTaken: number, timeLimit: number) => {
    const timeRatio = timeTaken / timeLimit; // 0 = fast, 1 = slow
    const isFast = timeRatio < 0.5; // Used less than 50% of time
    const isSlow = timeRatio > 0.8; // Used more than 80% of time
    const isHighScore = percentage >= 80;
    const isMediumScore = percentage >= 60;

    if (isHighScore && isFast) {
      return {
        message: "🎉 Excellent understanding! You demonstrated strong knowledge and quick thinking.",
        level: "excellent"
      };
    } else if (isHighScore && isSlow) {
      return {
        message: "👍 Good knowledge! You have a solid understanding but could work on speed.",
        level: "good"
      };
    } else if (isHighScore) {
      return {
        message: "✅ Well done! You have a good grasp of the material.",
        level: "good"
      };
    } else if (isMediumScore && isFast) {
      return {
        message: "📝 Needs conceptual clarity. Review the topics you missed to strengthen your understanding.",
        level: "needs-improvement"
      };
    } else if (isMediumScore && isSlow) {
      return {
        message: "📚 Needs more practice. Focus on understanding the concepts better.",
        level: "needs-practice"
      };
    } else if (isFast) {
      return {
        message: "⚠️ Needs conceptual clarity. Take time to understand the fundamentals.",
        level: "needs-improvement"
      };
    } else {
      return {
        message: "📖 Needs more practice. Review the material and try again.",
        level: "needs-practice"
      };
    }
  };

  if (isQuizComplete) {
    const { correctAnswers, totalQuestions, percentage } = calculateScore();
    const hintsUsed = usedHints.size;
    const averageTimePerQuestion = totalTimeTaken > 0 
      ? Math.round(totalTimeTaken / totalQuestions) 
      : 0;
    const knowledgeFeedback = getKnowledgeFeedback(percentage, totalTimeTaken, timeLimit);

    return (
      <div className={`min-h-screen p-6 flex items-center justify-center transition-all duration-500 ${
        isTransitioning ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
      }`}>
        <Card className="max-w-2xl w-full shadow-glow card-gradient">
          <CardHeader className="text-center pb-6">
            <div className="flex justify-center mb-4">
              <div className="p-4 bg-primary/10 rounded-2xl">
                <Trophy className="h-12 w-12 text-primary" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold text-foreground">
              Quiz Complete!
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-6">
            {/* Score Display */}
            <div className="text-center space-y-2">
              <div className="text-6xl font-bold bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent">
                {percentage}%
              </div>
              <p className="text-xl text-muted-foreground">
                {correctAnswers} out of {totalQuestions} correct
              </p>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Score</span>
                <span className="text-foreground font-medium">{percentage}%</span>
              </div>
              <Progress value={percentage} className="h-3" />
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 bg-success/10 rounded-lg">
                <CheckCircle className="h-6 w-6 text-success mx-auto mb-2" />
                <div className="text-2xl font-bold text-success">{correctAnswers}</div>
                <div className="text-sm text-muted-foreground">Correct</div>
              </div>
              
              <div className="text-center p-4 bg-destructive/10 rounded-lg">
                <XCircle className="h-6 w-6 text-destructive mx-auto mb-2" />
                <div className="text-2xl font-bold text-destructive">
                  {totalQuestions - correctAnswers}
                </div>
                <div className="text-sm text-muted-foreground">Incorrect</div>
              </div>
              
              <div className="text-center p-4 bg-warning/10 rounded-lg">
                <Lightbulb className="h-6 w-6 text-warning mx-auto mb-2" />
                <div className="text-2xl font-bold text-warning">{hintsUsed}</div>
                <div className="text-sm text-muted-foreground">Hints Used</div>
              </div>
            </div>

            {/* Timing Details */}
            <div className="space-y-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h3 className="font-semibold text-blue-900 flex items-center">
                <Clock className="h-5 w-5 mr-2" />
                Timing Details
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-blue-700 font-medium">Total Time Taken</p>
                  <p className="text-blue-900 text-lg font-bold">{formatTime(totalTimeTaken)}</p>
                </div>
                <div>
                  <p className="text-blue-700 font-medium">Time Allowed</p>
                  <p className="text-blue-900 text-lg font-bold">{formatTime(timeLimit)}</p>
                </div>
                <div>
                  <p className="text-blue-700 font-medium">Average Time per Question</p>
                  <p className="text-blue-900 text-lg font-bold">{formatTime(averageTimePerQuestion)}</p>
                </div>
                <div>
                  <p className="text-blue-700 font-medium">Time Remaining</p>
                  <p className="text-blue-900 text-lg font-bold">
                    {wasTimeUp ? "00:00 (Time's Up)" : formatTime(timeLimit - totalTimeTaken)}
                  </p>
                </div>
              </div>
            </div>

            {/* Knowledge Feedback */}
            <div className={`text-center p-4 rounded-lg ${
              knowledgeFeedback.level === "excellent" 
                ? "bg-green-50 border border-green-200"
                : knowledgeFeedback.level === "good"
                ? "bg-blue-50 border border-blue-200"
                : "bg-yellow-50 border border-yellow-200"
            }`}>
              <p className={`font-medium ${
                knowledgeFeedback.level === "excellent"
                  ? "text-green-800"
                  : knowledgeFeedback.level === "good"
                  ? "text-blue-800"
                  : "text-yellow-800"
              }`}>
                {knowledgeFeedback.message}
              </p>
            </div>

            {/* Performance Message (Legacy - keeping for compatibility) */}
            <div className="text-center p-4 bg-primary-subtle rounded-lg">
              <p className="text-foreground font-medium">
                {percentage >= 80 
                  ? "🎉 Excellent work! You have a strong understanding of the material."
                  : percentage >= 60
                  ? "👍 Good job! Consider reviewing the topics you missed."
                  : "📚 Keep studying! Practice makes perfect."
                }
              </p>
            </div>

            {/* Action Button */}
            <div className="flex justify-center pt-4">
              <Button
                size="lg"
                onClick={() => {
                  playTapSound();
                  onRestart();
                }}
                className="quiz-gradient px-8 py-3 transition-bounce hover:scale-105 active:scale-95"
              >
                <RotateCcw className="mr-2 h-5 w-5" />
                Try Another Quiz
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-6 relative transition-all duration-300 ${
      isTransitioning ? 'opacity-0 translate-x-4' : 'opacity-100 translate-x-0'
    }`}>
      {/* Timer Display - Top Right Corner */}
      <div className="fixed top-4 right-4 z-50">
        <div className={`flex items-center space-x-2 px-4 py-2 rounded-lg shadow-lg ${
          timeRemaining <= 10 
            ? "bg-red-500 text-white animate-pulse" 
            : timeRemaining <= 30
            ? "bg-orange-500 text-white"
            : "bg-primary text-white"
        }`}>
          <Clock className="h-5 w-5" />
          <span className="font-mono text-lg font-bold">{formatTime(timeRemaining)}</span>
        </div>
        {/* Timer Progress Bar */}
        <div className="mt-2 w-full bg-gray-200 rounded-full h-2 overflow-hidden">
          <div 
            className={`h-full transition-all duration-1000 ${
              timeRemaining <= 10 
                ? "bg-red-600" 
                : timeRemaining <= 30
                ? "bg-orange-500"
                : "bg-primary"
            }`}
            style={{ width: `${100 - timeProgress}%` }}
          />
        </div>
      </div>

      {/* Hint Display - Center Right Corner (below timer) */}
      {showHint && (
        <div className="fixed top-32 right-4 z-50 w-80 animate-in slide-in-from-right duration-300 transform transition-all">
          <div className="bg-gradient-to-br from-yellow-400 via-amber-400 to-orange-400 rounded-xl shadow-2xl border-2 border-yellow-300 p-6">
            <div className="flex items-start space-x-3">
              <div className="p-2 bg-yellow-500 rounded-full">
                <Lightbulb className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-yellow-900 mb-2">💡 Hint</h3>
                <p className="text-yellow-900 text-base leading-relaxed font-medium">
                  {currentHint}
                </p>
              </div>
              <button
                onClick={() => setShowHint(false)}
                className="text-yellow-900 hover:text-yellow-700 transition-colors"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Answer Feedback - Bottom Right Corner */}
      {answerFeedback && (
        <div className={`fixed bottom-4 right-4 z-50 w-80 animate-in slide-in-from-right duration-300 transform transition-all ${
          answerFeedback.isCorrect 
            ? "bg-gradient-to-br from-green-500 to-emerald-600" 
            : "bg-gradient-to-br from-red-500 to-rose-600"
        } rounded-xl shadow-2xl border-2 ${
          answerFeedback.isCorrect 
            ? "border-green-400" 
            : "border-red-400"
        } p-6`}>
          <div className="flex items-start space-x-3">
            <div className={`p-2 rounded-full ${
              answerFeedback.isCorrect 
                ? "bg-green-600" 
                : "bg-red-600"
            }`}>
              {answerFeedback.isCorrect ? (
                <CheckCircle className="h-6 w-6 text-white" />
              ) : (
                <XCircle className="h-6 w-6 text-white" />
              )}
            </div>
            <div className="flex-1">
              <h3 className={`text-lg font-bold mb-2 ${
                answerFeedback.isCorrect 
                  ? "text-green-100" 
                  : "text-red-100"
              }`}>
                {answerFeedback.isCorrect ? "✅ Correct!" : "❌ Incorrect!"}
              </h3>
              <p className={`text-base leading-relaxed font-medium ${
                answerFeedback.isCorrect 
                  ? "text-green-50" 
                  : "text-red-50"
              }`}>
                {answerFeedback.message}
              </p>
              {!answerFeedback.isCorrect && answerFeedback.correctAnswer && (
                <div className="mt-3 p-3 bg-white/20 rounded-lg border border-white/30">
                  <p className={`text-sm font-semibold mb-1 ${
                    answerFeedback.isCorrect 
                      ? "text-green-100" 
                      : "text-red-100"
                  }`}>
                    Correct Answer:
                  </p>
                  <p className={`text-base font-bold ${
                    answerFeedback.isCorrect 
                      ? "text-green-50" 
                      : "text-red-50"
                  }`}>
                    {answerFeedback.correctAnswer}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Brain className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Quiz in Progress</h1>
              <p className="text-muted-foreground">
                Question {currentQuestionIndex + 1} of {questions.length}
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <Badge variant="secondary" className="px-3 py-1">
              <Lightbulb className="h-4 w-4 mr-1" />
              {credits} credits
            </Badge>
          </div>
        </div>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="text-foreground font-medium">
              {Math.round(((currentQuestionIndex + 1) / questions.length) * 100)}%
            </span>
          </div>
          <Progress 
            value={((currentQuestionIndex + 1) / questions.length) * 100} 
            className="h-3"
          />
        </div>

        {/* Question Card */}
        <Card key={questionKey} className={`shadow-card card-gradient transition-all duration-300 ${
          isTransitioning ? 'opacity-0 scale-95 translate-y-4' : 'opacity-100 scale-100 translate-y-0'
        }`}>
          <CardHeader>
            <CardTitle className="text-xl text-foreground leading-relaxed">
              {currentQuestion.question}
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-4">
            {/* Options */}
            <div className="space-y-3">
              {currentQuestion.options.map((option, index) => {
                const isSelected = selectedOption === index;
                const isCorrect = index === currentQuestion.correctAnswerIndex;
                const isUserAnswer = hasAnswered?.selectedAnswer === index;
                
                // Remove duplicate letter prefix from option text (e.g., "A. ", "A)", "A. A)", etc.)
                const letterPrefix = String.fromCharCode(65 + index); // A, B, C, D
                let cleanOption = option.trim();
                
                // Remove patterns like "A. ", "A)", "A. A)", "A) ", etc.
                const patterns = [
                  new RegExp(`^${letterPrefix}\\.\\s*${letterPrefix}[.)]`, 'i'), // "A. A)" or "A. A."
                  new RegExp(`^${letterPrefix}\\.\\s*`, 'i'), // "A. "
                  new RegExp(`^${letterPrefix}\\)\\s*`, 'i'), // "A) "
                  new RegExp(`^${letterPrefix}\\s+`, 'i'), // "A "
                ];
                
                for (const pattern of patterns) {
                  cleanOption = cleanOption.replace(pattern, '');
                }
                
                let buttonVariant: "default" | "outline" | "secondary" = "outline";
                let className = "h-auto p-4 text-left justify-start transition-smooth hover:border-primary whitespace-normal break-words";
                
                if (showAnswer || hasAnswered) {
                  if (isCorrect) {
                    className += " border-success bg-success/10 text-success";
                  } else if (isUserAnswer && !isCorrect) {
                    className += " border-destructive bg-destructive/10 text-destructive";
                  }
                } else if (isSelected) {
                  buttonVariant = "default";
                  className += " quiz-gradient text-white";
                }

                return (
                  <Button
                    key={index}
                    variant={buttonVariant}
                    onClick={() => handleOptionSelect(index)}
                    disabled={showAnswer || !!hasAnswered}
                    className={cn("w-full", className)}
                  >
                    <div className="flex items-start w-full gap-3">
                      <span className="text-sm font-medium flex-shrink-0 mt-0.5">
                        {String.fromCharCode(65 + index)}.
                      </span>
                      <span className="flex-1 text-left break-words leading-relaxed">
                        {cleanOption}
                      </span>
                      {showAnswer || hasAnswered ? (
                        <span className="flex-shrink-0">
                          {isCorrect ? (
                            <CheckCircle className="h-5 w-5" />
                          ) : isUserAnswer ? (
                            <XCircle className="h-5 w-5" />
                          ) : null}
                        </span>
                      ) : null}
                    </div>
                  </Button>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex justify-between items-center pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  playTapSound();
                  handlePreviousQuestion();
                }}
                disabled={currentQuestionIndex === 0}
                className="transition-smooth hover:scale-105 active:scale-95"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Previous
              </Button>

              <Button
                variant="outline"
                onClick={() => {
                  playTapSound();
                  handleUseHint();
                }}
                disabled={!canUseHint}
                className="transition-smooth hover:scale-105 active:scale-95"
              >
                <Lightbulb className="mr-2 h-4 w-4" />
                Hint (-2 credits)
              </Button>

              <Button
                onClick={() => {
                  playTapSound();
                  handleNextQuestion();
                }}
                disabled={selectedOption === null && !hasAnswered}
                className="quiz-gradient transition-bounce hover:scale-105 active:scale-95"
              >
                {isLastQuestion ? "Finish Quiz" : "Next"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default QuizTaking;