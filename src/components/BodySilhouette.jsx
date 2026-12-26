import React, { useState } from 'react'
import { motion } from 'framer-motion'

const ZONES = [
  { key: 'left_arm', label: 'Left Arm' },
  { key: 'right_arm', label: 'Right Arm' },
  { key: 'trunk', label: 'Trunk' },
  { key: 'left_leg', label: 'Left Leg' },
  { key: 'right_leg', label: 'Right Leg' },
]

function zoneColor(seg) {
  if (!seg || !seg.muscle_kg) return 'rgba(141,150,173,0.35)'
  const fat = Number(seg.fat_kg) || 0
  const muscle = Number(seg.muscle_kg) || 1
  const ratio = fat / (muscle + fat) // lower = leaner
  if (ratio <= 0.22) return '#10f58c'
  if (ratio <= 0.28) return '#ffb82e'
  return '#38bdf8'
}

export function BodySilhouette({ segmental }) {
  const [activeKey, setActiveKey] = useState('trunk')
  if (!segmental) return null

  const activeMeta = ZONES.find((z) => z.key === activeKey) || ZONES[2]
  const activeSeg = segmental[activeMeta.key] || {}
  const muscle = Number(activeSeg.muscle_kg) || 0
  const fat = Number(activeSeg.fat_kg) || 0
  const total = muscle + fat
  const leanPct = total > 0 ? Math.round((muscle / total) * 100) : null

  const armDiff = Math.abs((segmental.left_arm?.muscle_kg || 0) - (segmental.right_arm?.muscle_kg || 0)).toFixed(1)
  const legDiff = Math.abs((segmental.left_leg?.muscle_kg || 0) - (segmental.right_leg?.muscle_kg || 0)).toFixed(1)

  const fillFor = (key) => {
    const col = zoneColor(segmental[key])
    return activeKey === key ? col : `${col}55`
  }

  return (
    <div className="bento-split" style={{ alignItems: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
        <svg viewBox="0 0 180 280" style={{ width: 170, height: 256, overflow: 'visible' }}>
          {/* Head */}
          <circle cx="90" cy="28" r="18" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />

          {/* Trunk */}
          <motion.path
            d="M 60 56 Q 90 50 120 56 L 114 140 Q 90 148 66 140 Z"
            fill={fillFor('trunk')}
            stroke={activeKey === 'trunk' ? '#fff' : 'rgba(255,255,255,0.2)'}
            strokeWidth={activeKey === 'trunk' ? 2 : 1.2}
            style={{ cursor: 'pointer', filter: activeKey === 'trunk' ? `drop-shadow(0 0 12px ${zoneColor(segmental.trunk)}88)` : 'none' }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setActiveKey('trunk')}
          />

          {/* Left Arm (viewer's left) */}
          <motion.path
            d="M 55 58 L 30 74 L 18 148 Q 26 154 34 148 L 46 86 L 56 80 Z"
            fill={fillFor('left_arm')}
            stroke={activeKey === 'left_arm' ? '#fff' : 'rgba(255,255,255,0.2)'}
            strokeWidth={activeKey === 'left_arm' ? 2 : 1.2}
            style={{ cursor: 'pointer', filter: activeKey === 'left_arm' ? `drop-shadow(0 0 12px ${zoneColor(segmental.left_arm)}88)` : 'none' }}
            onClick={() => setActiveKey('left_arm')}
          />

          {/* Right Arm (viewer's right) */}
          <motion.path
            d="M 125 58 L 150 74 L 162 148 Q 154 154 146 148 L 134 86 L 124 80 Z"
            fill={fillFor('right_arm')}
            stroke={activeKey === 'right_arm' ? '#fff' : 'rgba(255,255,255,0.2)'}
            strokeWidth={activeKey === 'right_arm' ? 2 : 1.2}
            style={{ cursor: 'pointer', filter: activeKey === 'right_arm' ? `drop-shadow(0 0 12px ${zoneColor(segmental.right_arm)}88)` : 'none' }}
            onClick={() => setActiveKey('right_arm')}
          />

          {/* Left Leg */}
          <motion.path
            d="M 67 146 L 88 149 L 83 256 Q 72 262 63 256 L 60 158 Z"
            fill={fillFor('left_leg')}
            stroke={activeKey === 'left_leg' ? '#fff' : 'rgba(255,255,255,0.2)'}
            strokeWidth={activeKey === 'left_leg' ? 2 : 1.2}
            style={{ cursor: 'pointer', filter: activeKey === 'left_leg' ? `drop-shadow(0 0 12px ${zoneColor(segmental.left_leg)}88)` : 'none' }}
            onClick={() => setActiveKey('left_leg')}
          />

          {/* Right Leg */}
          <motion.path
            d="M 92 149 L 113 146 L 120 158 L 117 256 Q 108 262 97 256 Z"
            fill={fillFor('right_leg')}
            stroke={activeKey === 'right_leg' ? '#fff' : 'rgba(255,255,255,0.2)'}
            strokeWidth={activeKey === 'right_leg' ? 2 : 1.2}
            style={{ cursor: 'pointer', filter: activeKey === 'right_leg' ? `drop-shadow(0 0 12px ${zoneColor(segmental.right_leg)}88)` : 'none' }}
            onClick={() => setActiveKey('right_leg')}
          />
        </svg>
      </div>

      <div className="stack-sm">
        <div className="row-wrap">
          {ZONES.map((z) => (
            <button
              key={z.key}
              type="button"
              className={`chip ${activeKey === z.key ? 'active' : ''}`}
              onClick={() => setActiveKey(z.key)}
            >
              {z.label}
            </button>
          ))}
        </div>

        <div className="stat-box stack-sm" style={{ gap: 8 }}>
          <div className="row-between">
            <span className="eyebrow">{activeMeta.label}</span>
            {leanPct != null && (
              <span className="badge badge-success mono">{leanPct}% lean tissue</span>
            )}
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <div className="tiny muted">Muscle Mass</div>
              <div className="kpi-num-md" style={{ color: 'var(--success)' }}>{muscle} kg</div>
            </div>
            <div>
              <div className="tiny muted">Segment Fat</div>
              <div className="kpi-num-md" style={{ color: 'var(--sky)' }}>{fat} kg</div>
            </div>
          </div>
        </div>

        <div className="tiny muted" style={{ lineHeight: 1.55 }}>
          Symmetry delta — Arms: <span className="mono">{armDiff} kg</span> • Legs: <span className="mono">{legDiff} kg</span>.{' '}
          {Number(armDiff) <= 0.2 && Number(legDiff) <= 0.2
            ? 'Well balanced left vs. right.'
            : 'Keep unilateral movements in your split to balance L/R.'}
        </div>

        <div className="row-wrap tiny muted" style={{ gap: 12 }}>
          <span className="row" style={{ gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10f58c' }} /> Lean zone</span>
          <span className="row" style={{ gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ffb82e' }} /> Moderate</span>
          <span className="row" style={{ gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#38bdf8' }} /> Fat-loss focus</span>
        </div>
      </div>
    </div>
  )
}
