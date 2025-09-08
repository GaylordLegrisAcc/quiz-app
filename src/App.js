import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';
import Question from './Question';
import Reponses from './Reponses';

const QUESTION_REASK_THRESHOLD = 3; // Number of questions to ask before re-asking a wrong one
const FEEDBACK_DISPLAY_TIME = 400; // Time in ms to display feedback before enabling next question

// Points for each mode
const MODE_POINTS = {
  duo: 1,
  carre: 3,
  cash: 5,
};

function App() {
  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [score, setScore] = useState(0);
  const [quizStarted, setQuizStarted] = useState(false);
  const [selectedMode, setSelectedMode] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [hasAnswered, setHasAnswered] = useState(false);
  const [isReadyForNextQuestion, setIsReadyForNextQuestion] = useState(false);
  const [focusedModeButtonIndex, setFocusedModeButtonIndex] = useState(0);
  const [username, setUsername] = useState('');
  const [userHistory, setUserHistory] = useState({});
  const [currentUserData, setCurrentUserData] = useState(null);
  const [questionsAskedCount, setQuestionsAskedCount] = useState(0);
  const [isGameComplete, setIsGameComplete] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [isPlayingImpossibleQuiz, setIsPlayingImpossibleQuiz] = useState(false);
  const [promptToPlayImpossible, setPromptToPlayImpossible] = useState(false);
  const [showOverrideButton, setShowOverrideButton] = useState(false);

  const modeButtonsRef = useRef([]);
  const nextQuestionButtonRef = useRef(null);
  const usernameInputRef = useRef(null);

  useEffect(() => {
    fetch('/questions.json')
      .then(response => response.json())
      .then(data => setQuestions(data))
      .catch(error => console.error('Error fetching questions:', error));

    const storedUserHistory = JSON.parse(localStorage.getItem('quizUserHistory')) || {};
    setUserHistory(storedUserHistory);
  }, []);

  const selectRandomQuestion = useCallback((userData) => {
    if (!questions.length || !userData) return;

    setIsReadyForNextQuestion(false);
    setExplanation('');
    setShowOverrideButton(false);

    let questionPool;

    if (isPlayingImpossibleQuiz) {
      const answeredCorrectlyMap = new Map(userData.correctlyAnsweredQuestions.map(q => [q.id, q.mode]));
      questionPool = questions.filter(q =>
        userData.impossibleQuestions.includes(q.id) &&
        answeredCorrectlyMap.get(q.id) !== 'cash'
      );
    } else {
      const answeredCorrectlyMap = new Map(userData.correctlyAnsweredQuestions.map(q => [q.id, q.mode]));

      let questionsToAsk = questions.filter(q =>
        answeredCorrectlyMap.get(q.id) !== 'cash' &&
        !(userData.impossibleQuestions && userData.impossibleQuestions.includes(q.id))
      );

      questionsToAsk.sort((a, b) => {
        const modeA = answeredCorrectlyMap.get(a.id) || '';
        const modeB = answeredCorrectlyMap.get(b.id) || '';
        const pointsA = MODE_POINTS[modeA] || 0;
        const pointsB = MODE_POINTS[modeB] || 0;
        return pointsA - pointsB;
      });

      let reaskableIncorrectQuestions = userData.incorrectlyAnsweredQuestions.filter(item => {
        return questionsAskedCount >= QUESTION_REASK_THRESHOLD;
      }).map(item => questions.find(q => q.id === item.id));

      reaskableIncorrectQuestions = reaskableIncorrectQuestions.filter(Boolean);

      questionPool = [...new Set([...questionsToAsk, ...reaskableIncorrectQuestions])];
    }

    if (questionPool.length === 0) {
      if (!isPlayingImpossibleQuiz && userData.impossibleQuestions && userData.impossibleQuestions.length > 0) {
        setPromptToPlayImpossible(true);
      } else {
        setCurrentQuestion(null);
        setFeedback('Félicitations ! Vous avez terminé le quiz !');
        setIsGameComplete(true);
      }
      return;
    }

    const randomIndex = Math.floor(Math.random() * questionPool.length);
    const nextQuestion = questionPool[randomIndex];

    setCurrentQuestion(nextQuestion);
    setSelectedMode(null);
    setFeedback('');
    setHasAnswered(false);
    setFocusedModeButtonIndex(0);
    setQuestionsAskedCount(prev => prev + 1);
    setIsGameComplete(false);
  }, [questions, questionsAskedCount, isPlayingImpossibleQuiz]);

  const handleUsernameSubmit = useCallback(() => {
    if (username.trim() === '') return;

    let userData = userHistory[username];
    if (!userData) {
      userData = {
        score: 0,
        correctlyAnsweredQuestions: [], // Now stores {id, mode}
        incorrectlyAnsweredQuestions: [],
        impossibleQuestions: [],
      };
    }
    setCurrentUserData(userData);
    setScore(userData.score);
    setQuizStarted(true);
    selectRandomQuestion(userData);
  }, [username, userHistory, selectRandomQuestion]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Enter') {
        if (!quizStarted && usernameInputRef.current === document.activeElement) {
          e.preventDefault();
          handleUsernameSubmit();
        } else if (quizStarted && isReadyForNextQuestion && nextQuestionButtonRef.current) {
          e.preventDefault();
          nextQuestionButtonRef.current.click();
        } else if (quizStarted && !selectedMode && !hasAnswered) {
          e.preventDefault();
          if (modeButtonsRef.current[focusedModeButtonIndex]) {
            modeButtonsRef.current[focusedModeButtonIndex].click();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [quizStarted, hasAnswered, selectedMode, focusedModeButtonIndex, username, handleUsernameSubmit, isReadyForNextQuestion]);

  // Set initial focus on mode buttons
  useEffect(() => {
    if (quizStarted && !selectedMode && !hasAnswered && modeButtonsRef.current[0]) {
      modeButtonsRef.current[0].focus();
    }
  }, [quizStarted, selectedMode, hasAnswered]);

  const handleAnswer = (isCorrect, mode) => {
    setHasAnswered(true);
    if (!currentUserData || !currentQuestion) return;

    let updatedUserData = { ...currentUserData };
    let pointsEarned = 0;

    if (isCorrect) {
      setShowOverrideButton(false);
      const currentQuestionId = currentQuestion.id;
      const previousAnswer = updatedUserData.correctlyAnsweredQuestions.find(q => q.id === currentQuestionId);

      const currentModePoints = MODE_POINTS[mode];
      const previousModePoints = previousAnswer ? MODE_POINTS[previousAnswer.mode] : 0;

      if (currentModePoints > previousModePoints) {
        pointsEarned = currentModePoints - previousModePoints;
        updatedUserData.score += pointsEarned;

        // Update or add the question with the new higher mode
        if (previousAnswer) {
          updatedUserData.correctlyAnsweredQuestions = updatedUserData.correctlyAnsweredQuestions.map(q =>
            q.id === currentQuestionId ? { id: currentQuestionId, mode: mode } : q
          );
        } else {
          updatedUserData.correctlyAnsweredQuestions.push({ id: currentQuestionId, mode: mode });
        }
      }

      setFeedback('Bonne réponse ! Vous avez gagné ' + pointsEarned + ' points. La bonne réponse était : ' + currentQuestion.reponse);

      // Remove from incorrectly answered if it was there
      updatedUserData.incorrectlyAnsweredQuestions = updatedUserData.incorrectlyAnsweredQuestions.filter(item => item.id !== currentQuestionId);

    } else {
      setShowOverrideButton(true);
      setFeedback('Mauvaise réponse. La bonne réponse était : ' + currentQuestion.reponse);

      const existingIncorrectIndex = updatedUserData.incorrectlyAnsweredQuestions.findIndex(item => item.id === currentQuestion.id);
      if (existingIncorrectIndex > -1) {
        updatedUserData.incorrectlyAnsweredQuestions[existingIncorrectIndex].lastAsked = Date.now();
      } else {
        updatedUserData.incorrectlyAnsweredQuestions.push({ id: currentQuestion.id, lastAsked: Date.now() });
      }
      // Ensure it's not in correctly answered if it was there for some reason
      updatedUserData.correctlyAnsweredQuestions = updatedUserData.correctlyAnsweredQuestions.filter(q => q.id !== currentQuestion.id);
      setQuestionsAskedCount(0);
    }

    if (currentQuestion.explanation) {
      setExplanation(currentQuestion.explanation);
    } else {
      setExplanation('');
    }

    setCurrentUserData(updatedUserData);
    setScore(updatedUserData.score);

    const newHistory = { ...userHistory, [username]: updatedUserData };
    localStorage.setItem('quizUserHistory', JSON.stringify(newHistory));
    setUserHistory(newHistory);

    setTimeout(() => {
      setIsReadyForNextQuestion(true);
      if (nextQuestionButtonRef.current) {
        nextQuestionButtonRef.current.focus();
      }
    }, FEEDBACK_DISPLAY_TIME);
  };

  const handleOverrideAnswer = () => {
    if (!currentUserData || !currentQuestion || !selectedMode) return;

    let updatedUserData = { ...currentUserData };

    // Remove from incorrectly answered
    updatedUserData.incorrectlyAnsweredQuestions = updatedUserData.incorrectlyAnsweredQuestions.filter(item => item.id !== currentQuestion.id);

    // Add to correctly answered & update score
    const currentQuestionId = currentQuestion.id;
    const previousAnswer = updatedUserData.correctlyAnsweredQuestions.find(q => q.id === currentQuestionId);

    const currentModePoints = MODE_POINTS[selectedMode];
    const previousModePoints = previousAnswer ? MODE_POINTS[previousAnswer.mode] : 0;

    let pointsEarned = 0;
    if (currentModePoints > previousModePoints) {
        pointsEarned = currentModePoints - previousModePoints;
        updatedUserData.score += pointsEarned;

        if (previousAnswer) {
            updatedUserData.correctlyAnsweredQuestions = updatedUserData.correctlyAnsweredQuestions.map(q =>
                q.id === currentQuestionId ? { id: currentQuestionId, mode: selectedMode } : q
            );
        } else {
            updatedUserData.correctlyAnsweredQuestions.push({ id: currentQuestionId, mode: selectedMode });
        }
    }

    // Update state and localStorage
    setCurrentUserData(updatedUserData);
    setScore(updatedUserData.score);

    const newHistory = { ...userHistory, [username]: updatedUserData };
    localStorage.setItem('quizUserHistory', JSON.stringify(newHistory));
    setUserHistory(newHistory);

    // Update feedback and hide button
    setFeedback('La question est maintenant considérée comme correcte. Vous avez gagné ' + pointsEarned + ' points.');
    setShowOverrideButton(false);
  };

  const handleModeSelection = (mode) => {
    setSelectedMode(mode);
  };

  const handleImpossibleQuestion = () => {
    if (!currentUserData || !currentQuestion) return;

    const updatedUserData = {
      ...currentUserData,
      impossibleQuestions: [...currentUserData.impossibleQuestions, currentQuestion.id]
    };

    setCurrentUserData(updatedUserData);

    const newHistory = { ...userHistory, [username]: updatedUserData };
    localStorage.setItem('quizUserHistory', JSON.stringify(newHistory));
    setUserHistory(newHistory);

    selectRandomQuestion(updatedUserData);
  };

  const startImpossibleQuiz = () => {
    setPromptToPlayImpossible(false);
    setIsPlayingImpossibleQuiz(true);
    selectRandomQuestion(currentUserData);
  };

  const handleDeclineImpossibleQuiz = () => {
    setPromptToPlayImpossible(false);
    setCurrentQuestion(null);
    setFeedback('Félicitations ! Vous avez répondu correctement à toutes les questions en mode Cash !');
    setIsGameComplete(true);
  };

  const handleResetGame = useCallback(() => {
    if (window.confirm("Êtes-vous sûr de vouloir réinitialiser votre partie ? Votre score et votre progression seront perdus.")) {
      const newUserData = {
        score: 0,
        correctlyAnsweredQuestions: [],
        incorrectlyAnsweredQuestions: [],
        impossibleQuestions: [],
      };
      const newHistory = { ...userHistory, [username]: newUserData };
      localStorage.setItem('quizUserHistory', JSON.stringify(newHistory));
      setUserHistory(newHistory);
      setCurrentUserData(newUserData);
      setScore(0);
      setQuizStarted(true); // Keep quiz started, just reset data
      selectRandomQuestion(newUserData);
      setIsGameComplete(false);
    }
  }, [username, userHistory, selectRandomQuestion]);

  const totalQuestions = questions.length;
  const answeredCorrectlyCount = currentUserData ? currentUserData.correctlyAnsweredQuestions.filter(q => q.mode === 'cash').length : 0;

  return (
    <div className="App">
      <h1>Quiz "Tout le monde veut prendre sa place"</h1>
      {!quizStarted ? (
        <div className="username-input">
          <p>Entrez votre pseudo pour commencer :</p>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Votre pseudo"
            ref={usernameInputRef}
          />
          <button onClick={handleUsernameSubmit}>Commencer le Quiz</button>
        </div>
      ) : (
        <div>
          <div className="quiz-header">
            <p>Joueur: {username} | Score: {score}</p>
            <p className="question-counter">Questions en mode Cash: {answeredCorrectlyCount} / {totalQuestions}</p>
            <button onClick={handleResetGame} className="reset-button">Réinitialiser la partie</button>
          </div>
          {isGameComplete ? (
            <div className="game-complete">
              <p>{feedback}</p>
              <button onClick={handleResetGame}>Réinitialiser la partie</button>
            </div>
          ) : (
            promptToPlayImpossible ? (
              <div>
                <p>Vous avez répondu à toutes les questions. Voulez-vous maintenant jouer les questions marquées comme 'impossibles' ?</p>
                <button onClick={startImpossibleQuiz}>Oui</button>
                <button onClick={handleDeclineImpossibleQuiz}>Non</button>
              </div>
            ) : (
              currentQuestion ? (
                <div>
                  <Question questionData={currentQuestion} />
                  {!selectedMode && !hasAnswered ? (
                    <div className="mode-selection">
                      <p>Choisissez un mode de jeu :</p>
                      <button
                        ref={el => modeButtonsRef.current[0] = el}
                        onClick={() => handleModeSelection('carre')}
                        className={focusedModeButtonIndex === 0 ? 'focused' : ''}
                      >
                        Carré
                      </button>
                      <button
                        ref={el => modeButtonsRef.current[1] = el}
                        onClick={() => handleModeSelection('duo')}
                        className={focusedModeButtonIndex === 1 ? 'focused' : ''}
                      >
                        Duo
                      </button>
                      <button
                        ref={el => modeButtonsRef.current[2] = el}
                        onClick={() => handleModeSelection('cash')}
                        className={focusedModeButtonIndex === 2 ? 'focused' : ''}
                      >
                        Cash
                      </button>
                      <button
                        ref={el => modeButtonsRef.current[3] = el}
                        onClick={handleImpossibleQuestion}
                        className={focusedModeButtonIndex === 3 ? 'focused' : ''}
                      >
                        Impossible
                      </button>
                    </div>
                  ) : (
                    selectedMode && (
                      <Reponses
                        propositions={currentQuestion.propositions}
                        reponseCorrecte={currentQuestion.reponse}
                        handleAnswer={(isCorrect) => handleAnswer(isCorrect, selectedMode)}
                        mode={selectedMode}
                        hasAnswered={hasAnswered}
                      />
                    )
                  )}
                  {feedback && <p className="feedback">{feedback}</p>}
                  {explanation && <p className="explanation">{explanation}</p>}
                  {hasAnswered && (
                    <div>
                      <button
                        ref={nextQuestionButtonRef}
                        onClick={() => selectRandomQuestion(currentUserData)}
                        disabled={!isReadyForNextQuestion}
                      >
                        Question Suivante
                      </button>
                      {showOverrideButton && (
                        <button onClick={handleOverrideAnswer}>
                          Forcer la bonne réponse
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p>Chargement des questions ou toutes les questions ont été répondues.</p>
              )
            )
          )}
        </div>
      )}
    </div>
  );
}

export default App;