import styled from 'styled-components';

export const SurveyContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: flex-start;
  min-height: 100vh;
  padding: 24px 16px;
  box-sizing: border-box;
  background: ${(props) => props.$background};
`;

export const SurveyCard = styled.div`
  width: 100%;
  max-width: 800px;
  min-width: 0;
  padding: 32px;
  box-sizing: border-box;
  border-radius: 16px;
  background: ${(props) => props.$background};

  @media (max-width: 600px) {
    padding: 20px 16px;
  }
`;

export const WelcomeHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 32px;

  @media (max-width: 600px) {
    gap: 14px;
    align-items: flex-start;
  }
`;

export const Mascot = styled.img`
  display: block;
  flex-shrink: 0;

  width: 150px;
  height: 150px;
  object-fit: contain;
  border-radius: 20px;

  filter: drop-shadow(0 4px 12px rgba(142, 221, 178, 0.15));

  @media (max-width: 600px) {
    width: 90px;
    height: 90px;
    border-radius: 14px;
  }
`;

export const WelcomeContent = styled.div`
  flex: 1;
  min-width: 0;
  color: ${(props) => props.$color};

  h1 {
    margin: 0 0 8px;
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.6px;
    line-height: 1.2;
  }

  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.7;
    opacity: 0.9;
  }

  @media (max-width: 600px) {
    h1 {
      font-size: 23px;
    }
  }
`;

export const Instructions = styled.p`
  margin: 0 0 16px;
  color: ${(props) => props.$color};
  opacity: 0.9;
  font-size: 14px;
  line-height: 1.6;
  text-align: left;
`;

export const Question = styled.div`
  margin: 32px 0 14px;
  padding: 16px 18px;

  background: ${(props) => (props.$accent ? `${props.$accent}24` : 'rgba(128, 128, 128, 0.12)')};

  border: 1px solid
    ${(props) => (props.$accent ? `${props.$accent}40` : 'rgba(128, 128, 128, 0.25)')};

  border-left: 5px solid ${(props) => props.$accent || '#b9a4f4'};

  border-radius: 10px;

  color: ${(props) => props.$color};
  font-size: 19px;
  font-weight: 700;
  line-height: 1.5;
  text-align: left;

  @media (max-width: 600px) {
    font-size: 17px;
    padding: 14px;
  }
`;

export const QuestionLabel = styled.div`
  margin-bottom: 6px;

  color: ${(props) => props.$color};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.2px;
  line-height: 1.5;
  text-transform: uppercase;
`;

export const SelectionOptions = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 8px;

  @media (max-width: 480px) {
    grid-template-columns: 1fr;
  }
`;

export const SelectionOption = styled.button`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;

  min-height: 44px;
  padding: 10px 14px;
  box-sizing: border-box;

  border: 1px solid ${(props) => (props.$selected ? props.$selectedBackground : props.$border)};

  border-radius: 9px;

  background: ${(props) => (props.$selected ? props.$selectedBackground : props.$background)};

  color: ${(props) => (props.$selected ? '#ffffff' : props.$color)};

  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;

  transition: background 150ms ease, border-color 150ms ease, transform 150ms ease;

  span {
    flex-shrink: 0;
    font-size: 19px;
    line-height: 1;
  }

  &:hover {
    border-color: ${(props) => props.$selectedBackground};
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0);
  }

  &:focus-visible {
    outline: 2px solid ${(props) => props.$selectedBackground};
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:hover,
    &:active {
      transform: none;
    }
  }
`;

export const Options = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  align-items: center;
  gap: 8px;
  margin: 24px 0 14px;
`;

export const Option = styled.input`
  justify-self: center;

  width: 22px;
  height: 22px;
  margin: 0;

  accent-color: ${(props) => props.$selectedBackground || '#b9a4f4'};

  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${(props) => props.$selectedBackground || '#b9a4f4'};
    outline-offset: 4px;
  }
`;

export const ScaleLabel = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;

  margin-bottom: 16px;

  font-size: 13px;
  font-weight: 500;
  line-height: 1.5;
  color: ${(props) => props.$color};
  opacity: 0.9;

  span:first-child {
    text-align: left;
  }

  span:nth-child(2) {
    text-align: center;
  }

  span:last-child {
    text-align: right;
  }
`;

export const SubmitButton = styled.button`
  display: block;
  width: 100%;
  margin-top: 32px;
  padding: 14px 24px;

  border: none;
  border-radius: 10px;

  background: ${(props) => props.$background};
  color: #ffffff;

  font-family: inherit;
  font-size: 16px;
  font-weight: 600;

  cursor: pointer;
  transition: opacity 150ms ease;

  &:hover {
    opacity: 0.9;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid ${(props) => props.$background};
    outline-offset: 4px;
  }
`;
