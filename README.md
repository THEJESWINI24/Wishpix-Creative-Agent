# WishPix Creative Agent

**WishPix Creative Agent** is an AI-powered creative application that transforms natural language prompts into AI-generated images. It provides a simple interface where users can express their creativity through text-based image generation.

## About the Project

WishPix is designed to make AI-powered image creation accessible through a simple and user-friendly web application.

The project integrates the **fal Agent SDK** to connect the application with AI-powered creative capabilities.

## Features

- Simple and user-friendly interface.
- Generate creative images using text prompts.
- AI integration using the fal Agent SDK.
- Frontend and backend integration.
- Backend API for processing creative requests.
- Environment-based API key management.

## Tech Stack

**Frontend**
- HTML5
- CSS3
- JavaScript

**Backend**
- Node.js
- JavaScript (ES Modules)

**AI Integration**
- fal Agent SDK
- fal.ai

**Development Tools**
- Visual Studio Code
- Git
- GitHub

## Project Structure

```text
Wishpix-Creative-Agent/
│
├── public/
│   ├── index.html
│   ├── README.md
│   ├── scripts/
│   │   └── script.js
│   └── styles/
│       └── style.css
│
├── server/
│   ├── fal-client.mjs
│   ├── server.mjs
│   └── test-fal.mjs
│
├── .gitignore
├── package.json
└── package-lock.json
```

## Getting Started

Follow these steps to run the project locally.

### 1. Clone the Repository

```bash
git clone https://github.com/THEJESWINI24/Wishpix-Creative-Agent.git
```

### 2. Navigate to the Project Directory

```bash
cd Wishpix-Creative-Agent
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory and add your fal API key:

```env
FAL_KEY=your_fal_api_key
```

Replace `your_fal_api_key` with your actual API key.

**Important:** Never upload your `.env` file or API credentials to GitHub.

### 5. Start the Backend Server

```bash
node --env-file=.env server/server.mjs
```

The backend server will run at:

```text
http://localhost:3000
```

## Learning Outcomes

Through this project, I gained practical experience in:

- Building a web application using HTML, CSS and JavaScript.
- Integrating AI capabilities into a web application.
- Working with Node.js and backend APIs.
- Managing environment variables and API credentials.
- Connecting frontend and backend components.
- Using Git and GitHub for version control.

## Future Improvements

- Add more creative image-generation options.
- Improve the user experience.
- Introduce image history and download functionality.
- Enhance error handling and application performance.

## Author

**Thejeswini S.**

Artificial Intelligence and Data Science Student

GitHub: [THEJESWINI24](https://github.com/THEJESWINI24)

**Live demo:** https://wishpix-creative-agent-2.onrender.com/

> The app is hosted on Render's free plan, which sleeps when idle. The first load can take up to a minute.