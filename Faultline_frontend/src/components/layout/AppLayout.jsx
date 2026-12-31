import { Outlet } from "react-router-dom";
import { useProject } from "../../context/useProject";
import Sidebar from "./Sidebar";
import ToastContainer from "../ui/Toast";

/** Every page renders its own <main>, so the link finds it rather than each page naming one. */
function skipToMain(event) {
  event.preventDefault();
  const main = document.querySelector("main");
  if (!main) return;
  main.tabIndex = -1;
  main.focus();
}

export default function AppLayout({ children }) {
  const { activeProject } = useProject();
  const outletKey = activeProject ? `cluster:${activeProject.clusterId}` : "organization";
  return (
    <div className="flex min-h-screen bg-[#F5F6F8]">
      <a
        href="#main"
        onClick={skipToMain}
        className="fixed left-3 top-3 z-50 -translate-y-20 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white focus:translate-y-0"
      >
        Skip to content
      </a>
      <Sidebar />
      <div id="main" className="flex-1 min-w-0 flex flex-col min-h-screen pt-14 lg:ml-64 lg:pt-0">
        {children ?? <Outlet key={outletKey} />}
      </div>
      <ToastContainer />
    </div>
  );
}
