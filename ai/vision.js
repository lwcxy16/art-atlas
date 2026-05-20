const fs = require('fs');
const path = require('path');

const API_KEY = process.env.ANTHROPIC_API_KEY || '';
const API_URL = 'https://api.anthropic.com/v1/messages';

function getMimeType(ext) {
  const map = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
  return map[ext.toLowerCase()] || 'image/jpeg';
}

async function analyzeWithClaude(imagePath) {
  const ext = path.extname(imagePath);
  const mimeType = getMimeType(ext);
  const imageBuffer = fs.readFileSync(imagePath);
  const base64 = imageBuffer.toString('base64');

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mimeType, data: base64 },
          },
          {
            type: 'text',
            text: `Analyze this artwork image and return a JSON object with these fields:
- artist: artist name in original language (string or null if unrecognizable)
- country: country name in English (string or null)
- type: one of "Photography", "Painting", "Sculpture", "Installation", "Other"
- year: creation year as integer (number or null)
- tags: array of 3-5 descriptive tags (string array)
- confidence: your confidence score from 0.0 to 1.0 (number)

Reply with ONLY the JSON object, no other text.`,
          },
        ],
      }],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Claude API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const text = data.content[0].text;

  // Parse JSON from the response (handle markdown code fences if present)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Could not parse JSON from AI response');
  return JSON.parse(jsonMatch[0]);
}

// Mock fallback
const MOCK_POOL = [
  { artist: '赵无极', country: 'China', type: 'Painting', year: 1965, tags: ['abstract', 'oil', 'lyrical abstraction'], confidence: 0.92 },
  { artist: '草间弥生', country: 'Japan', type: 'Installation', year: 2010, tags: ['polka dots', 'infinity room', 'contemporary'], confidence: 0.88 },
  { artist: 'Ansel Adams', country: 'United States', type: 'Photography', year: 1942, tags: ['landscape', 'black and white', 'nature'], confidence: 0.95 },
  { artist: 'Henry Moore', country: 'United Kingdom', type: 'Sculpture', year: 1968, tags: ['bronze', 'abstract', 'figurative'], confidence: 0.85 },
  { artist: 'Frida Kahlo', country: 'Mexico', type: 'Painting', year: 1940, tags: ['self-portrait', 'surrealism', 'folk'], confidence: 0.91 },
  { artist: 'Pablo Picasso', country: 'Spain', type: 'Painting', year: 1937, tags: ['cubism', 'abstract', 'modern'], confidence: 0.89 },
  { artist: 'Marina Abramović', country: 'Serbia', type: 'Other', year: 2005, tags: ['performance', 'contemporary', 'endurance'], confidence: 0.83 },
  { artist: 'Olafur Eliasson', country: 'Denmark', type: 'Installation', year: 2015, tags: ['light', 'nature', 'immersive'], confidence: 0.90 },
  { artist: '未知', country: null, type: 'Painting', year: null, tags: [], confidence: 0.30 },
];

let poolIndex = 0;

function mockAnalyze() {
  const result = { ...MOCK_POOL[poolIndex % MOCK_POOL.length] };
  poolIndex++;
  return result;
}

async function analyzeImage(filePath) {
  if (API_KEY) {
    try {
      return await analyzeWithClaude(filePath);
    } catch (err) {
      console.error('AI analysis failed, falling back to mock:', err.message);
    }
  }

  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 400));
  return mockAnalyze();
}

module.exports = { analyzeImage };
