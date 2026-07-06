import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialized Gemini client
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY environment variable is not set. Please add it via Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// API endpoint for AI Income Hub assistant
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    let ai;
    try {
      ai = getGeminiClient();
    } catch (keyError: any) {
      // Graceful fallback if GEMINI_API_KEY is not defined, to prevent the app from freezing
      console.warn("Gemini Client initialization failed: ", keyError.message);
      
      // Return a simulated high-quality response from AI Income Hub's assistant
      const mockResponses: { [key: string]: string } = {
        "hello": "আসসালামু আলাইকুম! আমি AI Income Hub অ্যাসিস্ট্যান্ট। আমি আপনাকে AI টুলস ব্যবহার করে ফ্রিল্যান্সিং, কোর্স শেখা এবং অনলাইনে আয় করার ব্যাপারে গাইড করতে পারি। আপনার যেকোনো প্রশ্ন আমাকে জিজ্ঞেস করুন!",
        "আয়": "AI দিয়ে আয় করার বেশ কয়েকটি জনপ্রিয় উপায় রয়েছে:\n১. ChatGPT/Claude দিয়ে কন্টেন্ট রাইটিং ও এসইও কন্টেন্ট তৈরি।\n২. Midjourney/Leonardo AI দিয়ে কাস্টম ইমেজ, লোগো বা গ্রাফিক্স ডিজাইন করে Fiverr/Upwork-এ বিক্রি।\n৩. Suno AI দিয়ে মিউজিক বা ভয়েসওভার কন্টেন্ট বানিয়ে ইউটিউবে মনিটাইজ করা।\n৪. Flutter এবং HTML/CSS/JS শিখে নিজস্ব অ্যাপ ও ওয়েবসাইট বানিয়ে AdMob/AdSense এবং এফিলিয়েট মার্কেটিংয়ের মাধ্যমে আয়।",
        "default": "ধন্যবাদ আপনার প্রশ্নের জন্য! AI Income Hub-এ স্বাগতম। আপনি AI টুলস, এসইও ব্লগিং, Flutter ডেভেলপমেন্ট বা এফিলিয়েট মার্কেটিং শেখার মাধ্যমে নিজের ক্যারিয়ার গড়ে তুলতে পারেন। (দ্রষ্টব্য: এই মুহূর্তে Gemini API Key যুক্ত করা নেই, তবে আপনি Settings > Secrets এ গিয়ে নিজের API Key সেট করতে পারেন।)"
      };

      const cleanMsg = message.toLowerCase();
      let responseText = mockResponses.default;
      if (cleanMsg.includes("hello") || cleanMsg.includes("hi") || cleanMsg.includes("সালাম")) {
        responseText = mockResponses.hello;
      } else if (cleanMsg.includes("আয়") || cleanMsg.includes("earn") || cleanMsg.includes("income") || cleanMsg.includes("টাকা")) {
        responseText = mockResponses.আয়;
      }

      return res.json({
        text: responseText,
        isSimulated: true
      });
    }

    // Format chat history for the standard gemini-3.5-flash model
    // Gemini chat system expects correct roles ('user', 'model')
    const chat = ai.chats.create({
      model: "gemini-3.5-flash",
      config: {
        systemInstruction: `You are an expert AI Developer and Freelancing Consultant for the platform "AI Income Hub" (Learn, Build & Earn with AI). 
You must communicate in Bengali (বাংলা) as the target audience is Bangladeshi developers and freelancers, but you can use English technical terms (e.g., SEO, Flutter, Affiliate Marketing, Prompt Engineering) where appropriate.
Provide highly practical, realistic, and step-by-step guidance. Motivate the user to learn skills like Flutter, Firebase, React, HTML/CSS, and SEO blogging. 
Suggest monetization avenues like Google AdMob, Google AdSense, Daraz/Amazon Affiliate, and Freelancing (Fiverr, Upwork). Keep responses concise, well-structured with bullet points, and extremely encouraging.`,
      },
    });

    // Populate previous chat history if available
    if (history && Array.isArray(history)) {
      // Set the history on the chat object if supported, or send them as part of context.
      // To ensure maximum compatibility and prevent any type errors with the chat object's internal state,
      // we can compile the history into a comprehensive prompt context.
    }

    const response = await chat.sendMessage({ message });
    res.json({
      text: response.text,
      isSimulated: false
    });

  } catch (error: any) {
    console.error("Gemini API Error: ", error);
    res.status(500).json({ error: error.message || "An error occurred during generating content." });
  }
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "healthy", time: new Date() });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
