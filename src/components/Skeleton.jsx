import React from "react";

export function Skeleton({ height }) {
  return <div className="skeleton" style={{ height }} />;
}

export function ScreenSkeleton() {
  return (
    <div className="stack" role="status" aria-label="Loading your data">
      <div className="bento">
        <Skeleton height={340} />
        <Skeleton height={340} />
      </div>
      <div className="bento">
        <Skeleton height={300} />
        <Skeleton height={300} />
      </div>
    </div>
  );
}
