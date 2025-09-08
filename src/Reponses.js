import React, { useState, useEffect, useRef } from 'react';

// Helper function to normalize strings for comparison
const normalizeString = (str) => {
  const stopWords = ['le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'd\'', 'au', 'aux', 'à', 'l\''];
  const regex = new RegExp(`\b(${stopWords.join('|')})\b`, 'g');
  return str
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD") // Normalize to decomposed form (e.g., é -> e + ´)
    .replace(/[̀-ͯ]/g, "") // Remove diacritics
    .replace(/-/g, ' ') // replace hyphens with spaces
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "") // Remove punctuation
    .replace(regex, '')
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .trim(); // Trim leading/trailing whitespace
};

function Reponses({ propositions, reponseCorrecte, handleAnswer, mode, hasAnswered }) {
  const [shuffledPropositions, setShuffledPropositions] = useState([]);
  const [cashAnswer, setCashAnswer] = useState('');
  const [focusedButtonIndex, setFocusedButtonIndex] = useState(0); // For answer buttons

  const answerButtonsRef = useRef([]);
  const cashInputRef = useRef(null);
  const cashSubmitButtonRef = useRef(null);

  useEffect(() => {
    let displayPropositions = [];
    if (mode === 'carre') {
      displayPropositions = [...propositions];
    } else if (mode === 'duo') {
      const incorrectPropositions = propositions.filter(prop => prop !== reponseCorrecte);
      if (incorrectPropositions.length > 0) {
        const randomIncorrect = incorrectPropositions[Math.floor(Math.random() * incorrectPropositions.length)];
        displayPropositions = [reponseCorrecte, randomIncorrect];
      } else {
        displayPropositions = [reponseCorrecte];
      }
    } else if (mode === 'cash') {
      displayPropositions = [];
    }
    setShuffledPropositions(displayPropositions.sort(() => Math.random() - 0.5));
    setFocusedButtonIndex(0); // Reset focused button index when propositions change
  }, [propositions, reponseCorrecte, mode]);

  useEffect(() => {
    if (mode === 'cash' && cashInputRef.current && !hasAnswered) {
      cashInputRef.current.focus();
    } else if (mode !== 'cash' && answerButtonsRef.current[0] && !hasAnswered) {
      answerButtonsRef.current[0].focus();
    }
  }, [mode, hasAnswered, shuffledPropositions]);

  const handleButtonClick = (proposition) => {
    if (!hasAnswered) {
      handleAnswer(normalizeString(proposition) === normalizeString(reponseCorrecte), mode);
    }
  };

  const handleCashSubmit = () => {
    if (!hasAnswered) {
      const normalizedUserAnswer = normalizeString(cashAnswer);
      const normalizedCorrectAnswer = normalizeString(reponseCorrecte);

      let isCorrect = false;
      if (normalizedUserAnswer === normalizedCorrectAnswer) {
        isCorrect = true;
      } else {
        // Split into words for more flexible matching
        const userWords = normalizedUserAnswer.split(' ').filter(word => word.length > 0);
        const correctWords = normalizedCorrectAnswer.split(' ').filter(word => word.length > 0);

        // Check if all user's words are present in the correct answer's words
        if (userWords.length > 0 && userWords.every(userWord => correctWords.includes(userWord))) {
          isCorrect = true;
        }
      }
      handleAnswer(isCorrect, mode);
    }
  };

  const handleCashKeyDown = (e) => {
    if (e.key === 'Enter' && !hasAnswered) {
      e.stopPropagation(); // Stop event propagation
      handleCashSubmit();
    }
  };

  const handleAnswerButtonKeyDown = (e, index) => {
    if (hasAnswered) return;

    const numButtons = shuffledPropositions.length;
    let newIndex = focusedButtonIndex;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      newIndex = (focusedButtonIndex + 1) % numButtons;
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      newIndex = (focusedButtonIndex - 1 + numButtons) % numButtons;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleButtonClick(shuffledPropositions[focusedButtonIndex]);
      return;
    }
    setFocusedButtonIndex(newIndex);
    if (answerButtonsRef.current[newIndex]) {
      answerButtonsRef.current[newIndex].focus();
    }
  };

  return (
    <div className="reponses-container">
      {mode === 'cash' ? (
        <div>
          <p>Mode Cash: Entrez votre réponse :</p>
          <input
            type="text"
            value={cashAnswer}
            onChange={(e) => setCashAnswer(e.target.value)}
            onKeyDown={handleCashKeyDown}
            disabled={hasAnswered}
            ref={cashInputRef}
          />
          <button onClick={handleCashSubmit} disabled={hasAnswered} ref={cashSubmitButtonRef}>
            Valider
          </button>
        </div>
      ) : (
        shuffledPropositions.map((proposition, index) => (
          <button
            key={index}
            ref={el => answerButtonsRef.current[index] = el}
            onClick={() => handleButtonClick(proposition)}
            onKeyDown={(e) => handleAnswerButtonKeyDown(e, index)}
            disabled={hasAnswered}
            className={focusedButtonIndex === index ? 'focused' : ''}
          >
            {proposition}
          </button>
        ))
      )}
    </div>
  );
}

export default Reponses;
