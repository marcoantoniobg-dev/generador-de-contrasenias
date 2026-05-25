'use strict';

const CHARS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers:   '0123456789',
  symbols:   '!@#$%^&*()-_=+[]{}|;:,.<>?',
};

const STRENGTH_LEVELS = [
  { label: 'Muy débil',  cls: 'weak',   bars: 1 },
  { label: 'Débil',      cls: 'weak',   bars: 1 },
  { label: 'Regular',    cls: 'fair',   bars: 2 },
  { label: 'Buena',      cls: 'good',   bars: 3 },
  { label: 'Muy fuerte', cls: 'strong', bars: 4 },
];

// Elements
const form            = document.getElementById('options-form');
const lengthSlider    = document.getElementById('length-slider');
const lengthValue     = document.getElementById('length-value');
const optUppercase    = document.getElementById('opt-uppercase');
const optLowercase    = document.getElementById('opt-lowercase');
const optNumbers      = document.getElementById('opt-numbers');
const optSymbols      = document.getElementById('opt-symbols');
const passwordOutput  = document.getElementById('password-output');
const btnCopy         = document.getElementById('btn-copy');
const btnToggle       = document.getElementById('btn-toggle-visibility');
const copyFeedback    = document.getElementById('copy-feedback');
const optionsError    = document.getElementById('options-error');
const strengthBars    = [1, 2, 3, 4].map(n => document.getElementById('strength-bar-' + n));
const strengthLabel   = document.getElementById('strength-label');
const iconEye         = document.getElementById('icon-eye');
const iconEyeOff      = document.getElementById('icon-eye-off');
const iconCopy        = document.getElementById('icon-copy');
const iconCheck       = document.getElementById('icon-check');

let currentPassword = '';
let isVisible = true;
let copyFeedbackTimer = null;

function buildCharset() {
  let charset = '';
  if (optUppercase.checked) charset += CHARS.uppercase;
  if (optLowercase.checked) charset += CHARS.lowercase;
  if (optNumbers.checked)   charset += CHARS.numbers;
  if (optSymbols.checked)   charset += CHARS.symbols;
  return charset;
}

function getActivePoolTypes() {
  const pools = [];
  if (optUppercase.checked) pools.push(CHARS.uppercase);
  if (optLowercase.checked) pools.push(CHARS.lowercase);
  if (optNumbers.checked)   pools.push(CHARS.numbers);
  if (optSymbols.checked)   pools.push(CHARS.symbols);
  return pools;
}

function generatePassword(length, charset, pools) {
  const array = new Uint32Array(length + pools.length);
  crypto.getRandomValues(array);

  // Guarantee at least one char from each active pool
  const guaranteed = pools.map((pool, i) => pool[array[length + i] % pool.length]);

  // Fill the rest randomly from the full charset
  const rest = Array.from({ length: length - guaranteed.length }, (_, i) =>
    charset[array[i] % charset.length]
  );

  const combined = guaranteed.concat(rest);

  // Shuffle via Fisher-Yates using crypto randomness
  const shuffleNums = new Uint32Array(combined.length);
  crypto.getRandomValues(shuffleNums);
  for (let i = combined.length - 1; i > 0; i--) {
    const j = shuffleNums[i] % (i + 1);
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }

  return combined.join('');
}

function calculateStrength(password, pools) {
  const len = password.length;
  const poolCount = pools.length;

  let score = 0;
  if (len >= 8)  score++;
  if (len >= 16) score++;
  if (poolCount >= 2) score++;
  if (poolCount >= 4) score++;

  return Math.min(score, STRENGTH_LEVELS.length - 1);
}

function updateStrengthUI(score) {
  const level = STRENGTH_LEVELS[score];

  strengthBars.forEach((bar, i) => {
    bar.className = 'strength__bar';
    if (i < level.bars) {
      bar.classList.add('strength__bar--' + level.cls);
    }
  });

  strengthLabel.className = 'strength__label strength__label--' + level.cls;
  strengthLabel.textContent = level.label;
}

function resetStrengthUI() {
  strengthBars.forEach(bar => { bar.className = 'strength__bar'; });
  strengthLabel.className = 'strength__label';
  strengthLabel.textContent = '';
}

function renderPassword(password) {
  passwordOutput.classList.remove('password-display__text--placeholder');
  passwordOutput.textContent = password;
  if (!isVisible) {
    passwordOutput.classList.add('password-display__text--blurred');
  } else {
    passwordOutput.classList.remove('password-display__text--blurred');
  }
}

function showPlaceholder() {
  passwordOutput.classList.add('password-display__text--placeholder');
  passwordOutput.classList.remove('password-display__text--blurred');
  passwordOutput.textContent = 'Tu contraseña aparecerá aquí';
  resetStrengthUI();
  currentPassword = '';
}

function handleGenerate(event) {
  event.preventDefault();

  const charset = buildCharset();
  if (!charset) {
    optionsError.textContent = 'Selecciona al menos un tipo de carácter.';
    showPlaceholder();
    return;
  }
  optionsError.textContent = '';

  const length = parseInt(lengthSlider.value, 10);
  const pools = getActivePoolTypes();
  currentPassword = generatePassword(length, charset, pools);

  renderPassword(currentPassword);
  const score = calculateStrength(currentPassword, pools);
  updateStrengthUI(score);
}

function handleToggleVisibility() {
  isVisible = !isVisible;
  if (isVisible) {
    iconEye.classList.remove('icon--hidden');
    iconEyeOff.classList.add('icon--hidden');
    btnToggle.setAttribute('aria-label', 'Ocultar contraseña');
    passwordOutput.classList.remove('password-display__text--blurred');
  } else {
    iconEye.classList.add('icon--hidden');
    iconEyeOff.classList.remove('icon--hidden');
    btnToggle.setAttribute('aria-label', 'Mostrar contraseña');
    if (currentPassword) {
      passwordOutput.classList.add('password-display__text--blurred');
    }
  }
}

async function handleCopy() {
  if (!currentPassword) return;

  try {
    await navigator.clipboard.writeText(currentPassword);
    iconCopy.classList.add('icon--hidden');
    iconCheck.classList.remove('icon--hidden');
    copyFeedback.textContent = '¡Copiado al portapapeles!';

    clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => {
      iconCopy.classList.remove('icon--hidden');
      iconCheck.classList.add('icon--hidden');
      copyFeedback.textContent = '';
    }, 2000);
  } catch {
    copyFeedback.textContent = 'No se pudo copiar. Selecciona manualmente.';
  }
}

function handleLengthChange() {
  lengthValue.textContent = lengthSlider.value;
}

// Event listeners
form.addEventListener('submit', handleGenerate);
btnToggle.addEventListener('click', handleToggleVisibility);
btnCopy.addEventListener('click', handleCopy);
lengthSlider.addEventListener('input', handleLengthChange);
