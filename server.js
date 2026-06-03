
const express = require('express');

const cors = require('cors');
const multer = require("multer");
const pdf_Parse = require("pdf-parse");
console.log(pdf_Parse);
const fs = require("fs");

const app = express();

app.use(cors());
app.use(express.json());
require('dotenv').config();

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const endpoint = "https://models.github.ai/inference/chat/completions";
const model = "mistral-ai/mistral-small-2503";
const apiVersion = "2026-05-27"
const upload = multer({
  dest: "uploads/",
});

app.post("/analyze", upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "No resume uploaded",
      });
    }
    const fileBuffer = fs.readFileSync(req.file.path);

    const pdfData = await pdf_Parse(fileBuffer);

    const resumeText = pdfData.text;


    const prompt = `
You are an expert ATS resume analyzer.

Analyze the following resume.

Return in JSON format strictly, don't include any other text apart from the json formatted:
1. Resume Score (out of 100), call it just "Resume Score"
2. Strengths
3. Weaknesses
4. Missing Skills
5. ATS Optimization Tips
6. Suggested Job Roles

Resume:
${resumeText}
`;
    const response = await fetch(endpoint,
        {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          "X-GitHub-Api-Version": apiVersion,
          "Content-Type": "application/json",
      },
        body: JSON.stringify({
          model: model,
          messages: [
            {
                role: "system",
                content:
                "You are a professional resume analyzer and ATS expert.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
          temperature: 0.7,
          max_tokens: 1000,
        }),
      }
    );

    const data = await response.json();
    console.log(data.choices[0].message);
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      analysis: data.choices[0].message.content,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Something went wrong",
    });
  }
});

const PORT = 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
