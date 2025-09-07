import React from 'react';

function Question({ questionData }) {
  return (
    <div className="question-container">
      <h2>{questionData.question}</h2>
      <p>Thème: {questionData.theme} | Difficulté: {questionData.difficulty}/10</p>
    </div>
  );
}

export default Question;