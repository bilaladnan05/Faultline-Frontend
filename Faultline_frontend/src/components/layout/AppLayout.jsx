import { Outlet } from "react-router-dom";
import { useProject } from "../../context/useProject";
import Sidebar from "./Sidebar";
import ToastContainer from "../ui/Toast";

export default function AppLayout({ children }) {
  const { activeProject } = useProject();
  const outletKey = activeProject ? `cluster:${activeProject.clusterId}` : "organization";
  return (
    <div className="flex min-h-screen bg-[#F5F6F8]">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col ml-64 min-h-screen">
        {children ?? <Outlet key={outletKey} />}
      </div>
      <ToastContainer />
    </div>
  );
}
