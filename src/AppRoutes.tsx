import { Navigate, Route, Routes } from "react-router";
import { BoardPage } from "./board/BoardPage";
import { SettingsPage } from "./board/SettingsPage";
import { HubPage } from "./hub/HubPage";
import { RoadmapPage } from "./roadmap/RoadmapPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HubPage />} />
      <Route path="/roadmap" element={<RoadmapPage />} />
      <Route path="/todo" element={<BoardPage />} />
      <Route path="/todo/:project" element={<BoardPage />} />
      <Route path="/hub" element={<Navigate to="/" replace />} />
      <Route path="/parametres" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
