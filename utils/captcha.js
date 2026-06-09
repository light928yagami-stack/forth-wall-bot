/**
 * Captcha Utility — generates math problems for verification
 */

const captchaStore = new Map(); // userId → { answer, timestamp }

// Cleanup old captchas every 5 minutes
setInterval(() => {
  const cutoff = Date.now() - 300000;
  for (const [key, data] of captchaStore.entries()) {
    if (data.timestamp < cutoff) captchaStore.delete(key);
  }
}, 300000);

/**
 * Generate a math captcha problem
 * Returns: { question, userId }
 */
function generateCaptcha(userId) {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  
  let a, b, answer;
  
  switch (op) {
    case '+':
      a = Math.floor(Math.random() * 50) + 10;
      b = Math.floor(Math.random() * 50) + 10;
      answer = a + b;
      break;
    case '-':
      a = Math.floor(Math.random() * 80) + 20;
      b = Math.floor(Math.random() * a) + 1; // b < a so result is positive
      answer = a - b;
      break;
    case '×':
      a = Math.floor(Math.random() * 12) + 2;
      b = Math.floor(Math.random() * 9) + 2;
      answer = a * b;
      break;
  }

  // Store answer temporarily (expires in 5 min)
  captchaStore.set(userId, {
    answer,
    timestamp: Date.now(),
  });

  return {
    question: `🧮 **Math Challenge:** What is **${a} ${op} ${b}**?`,
    hint: `(Enter the number only, e.g., \`${answer}\`)`,
  };
}

/**
 * Verify a captcha answer
 * Returns: true/false
 */
function verifyCaptcha(userId, userAnswer) {
  const data = captchaStore.get(userId);
  if (!data) return false;
  
  // Convert to number (handle both string and number inputs)
  const parsed = parseInt(userAnswer, 10);
  const correct = data.answer === parsed;
  
  // Always remove after check (prevents replay)
  captchaStore.delete(userId);
  
  return correct;
}

module.exports = {
  generateCaptcha,
  verifyCaptcha,
};
