import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import {
  SurveyContainer,
  SurveyCard,
  WelcomeHeader,
  WelcomeContent,
  Mascot,
  Instructions,
  Question,
  QuestionLabel,
  SelectionOptions,
  SelectionOption,
  Options,
  Option,
  ScaleLabel,
  SubmitButton,
} from './PreGameSurvey.styles';

import {
  interestOptions,
  relationshipOptions,
  conversationTopicOptions,
  personalityOptions,
} from './surveyOptions';

import { useTheme } from '../../context/ThemeContext';
import { updateUserSettings } from '../../store/thunks';

const PREFER_NOT_TO_ANSWER = 'None / prefer not to answer';

const QUESTION_COLORS = {
  meetingPeople: '#B9A4F4',
  openingUp: '#8EDDB2',
  interests: '#F6CA86',
  relationships: '#F3A7C6',
  personality: '#8DCFF4',
  conversationTopics: '#C0B0E8',
  hiddenFact: '#F5B0A0',
};

function QuestionHeader({ question, label, accent, theme }) {
  return (
    <Question $accent={accent} $color={theme.colors.text}>
      <QuestionLabel $color={accent}>{label}</QuestionLabel>

      {question}
    </Question>
  );
}

function ComfortQuestion({ question, label, accent, name, value, onChange, labels, theme }) {
  return (
    <>
      <QuestionHeader question={question} label={label} accent={accent} theme={theme} />

      <Options>
        {[1, 2, 3, 4, 5, 6, 7].map((number) => (
          <Option
            key={number}
            type="radio"
            name={name}
            value={number}
            $selectedBackground={accent}
            aria-label={`${number} out of 7`}
            checked={value === number.toString()}
            onChange={(event) => onChange(event.target.value)}
          />
        ))}
      </Options>

      <ScaleLabel $color={theme.colors.text}>
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </ScaleLabel>
    </>
  );
}

function MultipleSelectionQuestion({
  question,
  label,
  accent,
  instructions,
  options,
  selected,
  onSelect,
  theme,
}) {
  return (
    <>
      <QuestionHeader question={question} label={label} accent={accent} theme={theme} />

      <Instructions $color={theme.colors.text}>{instructions}</Instructions>

      <SelectionOptions>
        {options.map(([emoji, label]) => (
          <SelectionOption
            key={label}
            type="button"
            aria-pressed={selected.includes(label)}
            $selected={selected.includes(label)}
            $background={theme.colors.card}
            $selectedBackground={theme.colors.primaryButton}
            $border={theme.colors.cardBorder}
            $color={theme.colors.text}
            onClick={() => onSelect(label)}
          >
            <span aria-hidden="true">{emoji}</span>
            {label}
          </SelectionOption>
        ))}
      </SelectionOptions>
    </>
  );
}

function PreGameSurvey() {
  const { theme } = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [isSaving, setIsSaving] = useState(false);
  const [submissionError, setSubmissionError] = useState('');

  const [interests, setInterests] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [conversationTopics, setConversationTopics] = useState([]);
  const [personalityTraits, setPersonalityTraits] = useState([]);

  const [answers, setAnswers] = useState({
    comfort: '',
    personalInformation: '',
    interestDetails: '',
    petDetails: '',
    otherRelationship: '',
    hiddenFact: '',
  });

  const handleAnswer = (question, value) => {
    setAnswers((previous) => ({
      ...previous,
      [question]: value,
    }));

    setSubmissionError('');
  };

  const toggleSelection = (setSelection, value) => {
    setSelection((previous) => {
      if (previous.includes(value)) {
        return previous.filter((item) => item !== value);
      }

      if (value === PREFER_NOT_TO_ANSWER) {
        return [PREFER_NOT_TO_ANSWER];
      }

      return [...previous.filter((item) => item !== PREFER_NOT_TO_ANSWER), value];
    });

    setSubmissionError('');
  };

  const removeSkippedAnswers = (selection) => {
    return selection.filter((item) => item !== PREFER_NOT_TO_ANSWER);
  };

  const textFieldStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '12px',
    marginTop: '12px',
    borderRadius: '10px',
    border: `1px solid ${theme.colors.cardBorder}`,
    background: theme.colors.card,
    color: theme.colors.text,
    fontSize: '14px',
    lineHeight: 1.6,
    fontFamily: 'inherit',
  };

  const handleSubmit = async () => {
    if (isSaving) return;

    if (!answers.comfort || !answers.personalInformation) {
      setSubmissionError('Please answer both comfort questions before submitting.');

      return;
    }

    setIsSaving(true);
    setSubmissionError('');

    const formData = {
      preGameSurvey: {
        comfort: answers.comfort,
        personalInformation: answers.personalInformation,

        interests: removeSkippedAnswers(interests),
        interestDetails: answers.interestDetails.trim(),

        relationships: removeSkippedAnswers(relationships),

        petDetails: relationships.includes('Pets') ? answers.petDetails.trim() : '',

        otherRelationship: relationships.includes('Other') ? answers.otherRelationship.trim() : '',

        personalityTraits: removeSkippedAnswers(personalityTraits),

        valuedQualities: [],

        conversationTopics: removeSkippedAnswers(conversationTopics),

        hiddenFact: answers.hiddenFact.trim(),
      },
    };

    try {
      await dispatch(updateUserSettings(formData)).unwrap();

      navigate('/members');
    } catch (error) {
      setSubmissionError('Unable to save your survey. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SurveyContainer $background={theme.colors.background}>
      <SurveyCard $background={theme.colors.card}>
        {/* WELCOME */}

        <WelcomeHeader>
          <Mascot src="/images/dinosaur-mascot.png" alt="" aria-hidden="true" />

          <WelcomeContent $color={theme.colors.text}>
            <h1>Let's get to know you!</h1>

            <p>Everyone has a story. We'd love to learn a little about yours!</p>

            <p style={{ marginTop: '8px' }}>
              There are no right or wrong answers. Just be yourself, and feel free to keep any
              written answers short.
            </p>
          </WelcomeContent>
        </WelcomeHeader>

        {/* 1. COMFORT MEETING STRANGERS */}

        <ComfortQuestion
          label="👋 Meeting people"
          accent={QUESTION_COLORS.meetingPeople}
          question="How comfortable are you meeting and talking with someone you've never met before?"
          name="comfort"
          value={answers.comfort}
          onChange={(value) => handleAnswer('comfort', value)}
          labels={[
            'Ahh, new people scare me',
            'Somewhere in between',
            'I love meeting new people!',
          ]}
          theme={theme}
        />

        {/* 2. COMFORT SHARING PERSONAL INFORMATION */}

        <ComfortQuestion
          label="💚 Opening up"
          accent={QUESTION_COLORS.openingUp}
          question="How comfortable are you sharing personal information with someone you've just met?"
          name="personalInformation"
          value={answers.personalInformation}
          onChange={(value) => handleAnswer('personalInformation', value)}
          labels={[
            'I take a while to warm up',
            'Somewhere in between',
            "There's no such thing as TMI!",
          ]}
          theme={theme}
        />

        {/* 3. INTERESTS AND FAVORITE THINGS */}

        <MultipleSelectionQuestion
          label="✨ Things you love"
          accent={QUESTION_COLORS.interests}
          question="What are some things you love or enjoy?"
          instructions="Select anything that interests you, makes you happy, or is a meaningful part of your life."
          options={interestOptions}
          selected={interests}
          onSelect={(value) => toggleSelection(setInterests, value)}
          theme={theme}
        />

        <div style={{ marginTop: '16px' }}>
          <label htmlFor="interestDetails" style={{ color: theme.colors.text }}>
            Anything else you love?
          </label>

          <Instructions $color={theme.colors.text}>
            Feel free to be more specific about anything you selected, or mention something we
            missed. A few words are plenty!
          </Instructions>

          <textarea
            id="interestDetails"
            value={answers.interestDetails}
            onChange={(event) => handleAnswer('interestDetails', event.target.value)}
            placeholder="e.g. Pokémon, iced coffee, orange cats, playing guitar... (Optional)"
            rows={2}
            style={{
              ...textFieldStyle,
              resize: 'vertical',
            }}
          />
        </div>

        {/* 4. MEANINGFUL RELATIONSHIPS */}

        <MultipleSelectionQuestion
          label="💕 Your connections"
          accent={QUESTION_COLORS.relationships}
          question="Which of the following relationships have been meaningful in your life?"
          instructions="Select any that you would feel comfortable talking about."
          options={relationshipOptions}
          selected={relationships}
          onSelect={(value) => toggleSelection(setRelationships, value)}
          theme={theme}
        />

        {relationships.includes('Pets') && (
          <div style={{ marginTop: '16px' }}>
            <label htmlFor="petDetails" style={{ color: theme.colors.text }}>
              What kind of pets?
            </label>

            <input
              id="petDetails"
              type="text"
              value={answers.petDetails}
              onChange={(event) => handleAnswer('petDetails', event.target.value)}
              placeholder="e.g. Two cats, a childhood dog (Optional)"
              style={textFieldStyle}
            />
          </div>
        )}

        {relationships.includes('Other') && (
          <div style={{ marginTop: '16px' }}>
            <label htmlFor="otherRelationship" style={{ color: theme.colors.text }}>
              Is there another meaningful relationship you'd like to mention?
            </label>

            <input
              id="otherRelationship"
              type="text"
              value={answers.otherRelationship}
              onChange={(event) => handleAnswer('otherRelationship', event.target.value)}
              placeholder="Optional"
              style={textFieldStyle}
            />
          </div>
        )}

        {/* 5. PERSONALITY */}

        <MultipleSelectionQuestion
          label="🌈 What makes you, you"
          accent={QUESTION_COLORS.personality}
          question="Which of these things describe your personality?"
          instructions="Select anything that sounds like you."
          options={personalityOptions}
          selected={personalityTraits}
          onSelect={(value) => toggleSelection(setPersonalityTraits, value)}
          theme={theme}
        />

        {/* 6. CONVERSATION TOPICS */}

        <MultipleSelectionQuestion
          label="💬 Let's talk"
          accent={QUESTION_COLORS.conversationTopics}
          question="Which of the following topics would you enjoy sharing personal experiences about?"
          instructions="Select as many as you'd like."
          options={conversationTopicOptions}
          selected={conversationTopics}
          onSelect={(value) => toggleSelection(setConversationTopics, value)}
          theme={theme}
        />

        {/* 7. SOMETHING PEOPLE WOULDN'T GUESS */}

        <QuestionHeader
          label="🧩 Another piece of you"
          accent={QUESTION_COLORS.hiddenFact}
          question="What's one thing people wouldn't guess about you?"
          theme={theme}
        />

        <Instructions $color={theme.colors.text}>
          It could be something funny, unusual, interesting, or personally meaningful. A short
          answer is perfectly fine.
        </Instructions>

        <textarea
          aria-label="Something people wouldn't guess about you"
          value={answers.hiddenFact}
          onChange={(event) => handleAnswer('hiddenFact', event.target.value)}
          placeholder="Share anything you'd like! (Optional)"
          rows={3}
          style={{
            ...textFieldStyle,
            resize: 'vertical',
          }}
        />

        {/* SUBMISSION ERROR */}

        {submissionError && (
          <p
            role="alert"
            style={{
              color: theme.colors.text,
              marginTop: '20px',
            }}
          >
            {submissionError}
          </p>
        )}

        {/* SUBMIT */}

        <SubmitButton
          type="button"
          onClick={handleSubmit}
          disabled={isSaving}
          $background={theme.colors.primaryButton}
        >
          {isSaving ? 'Saving...' : 'Submit'}
        </SubmitButton>
      </SurveyCard>
    </SurveyContainer>
  );
}

export default PreGameSurvey;
