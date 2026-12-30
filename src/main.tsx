import "./styles/index.css"
import { createRoot } from "react-dom/client"
import { App } from "./show/app"
import { openFilings } from "./source"

/** An empty screen explains nothing, so the loader says that something went wrong. */
const fail = (problem: unknown) => {
  console.error(problem)
  window.loader.fail()
}

const root = createRoot(document.getElementById("root")!, { onUncaughtError: fail })
openFilings()
  .then((opened) => root.render(<App {...opened} />))
  .catch(fail)
