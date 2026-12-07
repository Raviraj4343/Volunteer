import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {/* useTransitions={false}: React Router v8 wraps navigations in a React transition by
        default, which keeps the OLD page on screen (with no feedback) until the new page's
        code has downloaded, so a click looks like it did nothing and people click again.
        Without it, the loading spinner shows the moment you click. */}
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
  </StrictMode>
);
