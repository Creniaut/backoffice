import { Navigate, Route, Routes } from "react-router";
import { BoardPage } from "./board/BoardPage";
import { SettingsPage } from "./board/SettingsPage";
import { HubPage } from "./hub/HubPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/todo" replace />} />
      <Route path="/todo" element={<BoardPage />} />
      <Route path="/todo/:project" element={<BoardPage />} />
      <Route path="/hub" element={<HubPage />} />
      <Route path="/parametres" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/todo" replace />} />
    </Routes>
  );
}
