import "./styles/index.css"
import { createRoot } from "react-dom/client"
import { App } from "./show/app"

const root = createRoot(document.getElementById("root")!, {
  // an empty screen explains nothing, so the loader says that something went wrong
  onUncaughtError(problem) {
    console.error(problem)
    window.loader.fail()
  },
})
root.render(<App />)
