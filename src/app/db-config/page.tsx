"use client";

import React from "react";
import { DbConfigPanel } from "@/components/DbConfigPanel";

export default function DbConfigPage() {
  return (
    <div
      className="w-full h-full min-h-screen flex items-center justify-center p-4 overflow-auto"
      style={{
        background: "linear-gradient(180deg, #dff4fc 0%, #9bdbf2 55%, #49bbe5 100%)",
      }}
    >
      <DbConfigPanel standalone={true} />
    </div>
  );
}
