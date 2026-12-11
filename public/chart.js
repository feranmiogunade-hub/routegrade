const REASON_TEXT = {
  steep_climb: 'Steep Climb (Power Limit)',
  steep_descent: 'Steep Descent (Engine Brake)',
  sharp_curve: 'Sharp Curve Braking',
  rough_surface: 'Rough / Unpaved Surface',
  urban_chokepoint: 'Urban Chokepoint / Traffic',
  cruise: 'Normal Cruise'
};

export class TelemetryChart {
  constructor(canvas, tooltipEl, readoutEl, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tooltipEl = tooltipEl;
    this.readoutEl = readoutEl;
    this.onHoverSegment = callbacks.onHoverSegment || (() => {});
    this.onClickSegment = callbacks.onClickSegment || (() => {});
    this.segments = [];
    this.turnaroundKm = 0;
    this.hoverIdx = -1;
    this.pad = { top: 20, right: 54, bottom: 28, left: 54 };

    this._bindEvents();
    this._ro = new ResizeObserver(() => this.render());
    if (this.canvas.parentElement) {
      this._ro.observe(this.canvas.parentElement);
    }
  }

  setData(segments, turnaroundKm = 0) {
    this.segments = Array.isArray(segments) ? segments : [];
    this.turnaroundKm = Number(turnaroundKm) || 0;
    this.hoverIdx = -1;
    this.tooltipEl.classList.add('hidden');
    if (this.segments.length) {
      const last = this.segments[this.segments.length - 1];
      const modeTag = this.turnaroundKm > 0 ? ' (To & Fro)' : '';
      this.readoutEl.textContent = `0 – ${last.endKm.toFixed(1)} km${modeTag} · Hover profile to inspect`;
    } else {
      this.readoutEl.textContent = 'Ready';
    }
    this.render();
  }

  _bindEvents() {
    this.canvas.addEventListener('mousemove', (ev) => {
      if (!this.segments.length) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const plotW = rect.width - this.pad.left - this.pad.right;
      if (plotW <= 0) return;

      const totalKm = this.segments[this.segments.length - 1].endKm || 1;
      const frac = Math.max(0, Math.min(1, (x - this.pad.left) / plotW));
      const targetKm = frac * totalKm;

      // Binary search for segment containing targetKm
      let lo = 0;
      let hi = this.segments.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this.segments[mid].endKm < targetKm) lo = mid + 1;
        else hi = mid;
      }

      if (lo !== this.hoverIdx) {
        this.hoverIdx = lo;
        this.render();
      }
      this._updateTooltip(this.segments[lo], x, rect.width);
      this.onHoverSegment(this.segments[lo]);
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverIdx = -1;
      this.tooltipEl.classList.add('hidden');
      if (this.segments.length) {
        const last = this.segments[this.segments.length - 1];
        const modeTag = this.turnaroundKm > 0 ? ' (To & Fro)' : '';
        this.readoutEl.textContent = `0 – ${last.endKm.toFixed(1)} km${modeTag} · Hover profile to inspect`;
      }
      this.render();
      this.onHoverSegment(null);
    });

    this.canvas.addEventListener('click', () => {
      if (this.hoverIdx >= 0 && this.segments[this.hoverIdx]) {
        this.onClickSegment(this.segments[this.hoverIdx]);
      }
    });
  }

  _updateTooltip(seg, cursorX, containerW) {
    if (!seg) return;
    const kmMid = (seg.startKm + seg.endKm) / 2;
    const gradeSign = seg.gradePct > 0 ? '+' : '';
    const reasonLabel = REASON_TEXT[seg.reason] || 'Normal Cruise';
    const dirBadge = this.turnaroundKm > 0
      ? seg.direction === 'return'
        ? '<span style="color:#93C5FD;font-weight:700;">[FRO · RETURN]</span> '
        : '<span style="color:#6EE7B7;font-weight:700;">[TO · OUTBOUND]</span> '
      : '';

    this.readoutEl.textContent = `KM ${kmMid.toFixed(1)} · ${Math.round(seg.elevM)}m · ${gradeSign}${seg.gradePct.toFixed(1)}% · ${Math.round(seg.truckSpeedKmh)} km/h`;

    this.tooltipEl.innerHTML = `
      <div>${dirBadge}<strong>KM ${kmMid.toFixed(1)}</strong> · ${seg.roadName}</div>
      <div>Elev: <strong>${Math.round(seg.elevM)} m</strong> &nbsp;|&nbsp; Grade: <strong>${gradeSign}${seg.gradePct.toFixed(1)}%</strong></div>
      <div>Truck Speed: <strong>${Math.round(seg.truckSpeedKmh)} km/h</strong> (Base ${Math.round(seg.baselineSpeedKmh)})</div>
      <div>Surface: ${seg.surfaceLabel}</div>
      <div style="color:#FCD34D;font-weight:700;margin-top:2px;">${reasonLabel}</div>
    `;
    this.tooltipEl.classList.remove('hidden');

    const tipW = 215;
    const leftPos = cursorX + 16 + tipW > containerW ? Math.max(8, cursorX - tipW - 12) : cursorX + 14;
    this.tooltipEl.style.left = `${leftPos}px`;
  }

  render() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const width = parent.clientWidth;
    const height = parent.clientHeight || 220;
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const { left, right, top, bottom } = this.pad;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    if (plotW <= 10 || plotH <= 10) return;

    if (!this.segments.length) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Select stops and click "Calculate Truck KM & Terrain" to view elevation & slowdown profile', width / 2, height / 2);
      return;
    }

    const totalKm = Math.max(0.1, this.segments[this.segments.length - 1].endKm);
    let minElev = Infinity;
    let maxElev = -Infinity;
    let maxSpeed = 55;

    for (const s of this.segments) {
      if (s.elevM < minElev) minElev = s.elevM;
      if (s.elevM > maxElev) maxElev = s.elevM;
      if (s.truckSpeedKmh > maxSpeed) maxSpeed = s.truckSpeedKmh;
    }

    const elevRange = Math.max(40, maxElev - minElev);
    const elevMinAxis = Math.floor((minElev - elevRange * 0.08) / 10) * 10;
    const elevMaxAxis = Math.ceil((maxElev + elevRange * 0.14) / 10) * 10;
    const speedMaxAxis = Math.ceil(maxSpeed / 10) * 10 + 5;

    const xOf = (km) => left + (km / totalKm) * plotW;
    const yElev = (m) => top + plotH - ((m - elevMinAxis) / Math.max(1, elevMaxAxis - elevMinAxis)) * plotH;
    const ySpeed = (kmh) => top + plotH - (kmh / speedMaxAxis) * plotH;

    // 1. Horizontal grid lines
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    const yTicks = 4;
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    for (let t = 0; t <= yTicks; t++) {
      const frac = t / yTicks;
      const y = top + plotH * (1 - frac);
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(left + plotW, y);
      ctx.stroke();

      const elevLabel = Math.round(elevMinAxis + (elevMaxAxis - elevMinAxis) * frac);
      ctx.fillStyle = '#B45309';
      ctx.textAlign = 'right';
      ctx.fillText(`${elevLabel}m`, left - 6, y + 3.5);

      const spdLabel = Math.round(speedMaxAxis * frac);
      ctx.fillStyle = '#0F766E';
      ctx.textAlign = 'left';
      ctx.fillText(`${spdLabel}`, left + plotW + 6, y + 3.5);
    }

    // Axis legend headers
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#B45309';
    ctx.textAlign = 'left';
    ctx.fillText('ELEV (m)', left, 12);
    ctx.fillStyle = '#0F766E';
    ctx.textAlign = 'right';
    ctx.fillText('SPEED (km/h)', width - 4, 12);

    // 2. Vertical zone shading for climb / descent / slowdown bottlenecks
    for (const s of this.segments) {
      if (s.reason === 'cruise') continue;
      const x1 = xOf(s.startKm);
      const x2 = xOf(s.endKm);
      const w = Math.max(1.5, x2 - x1);
      if (s.reason === 'steep_climb') ctx.fillStyle = 'rgba(220, 38, 38, 0.11)';
      else if (s.reason === 'steep_descent') ctx.fillStyle = 'rgba(37, 99, 235, 0.10)';
      else ctx.fillStyle = 'rgba(217, 119, 6, 0.11)';
      ctx.fillRect(x1, top, w, plotH);
    }

    // 3. Elevation area fill & line
    const grad = ctx.createLinearGradient(0, top, 0, top + plotH);
    grad.addColorStop(0, 'rgba(217, 119, 6, 0.28)');
    grad.addColorStop(1, 'rgba(217, 119, 6, 0.03)');

    ctx.beginPath();
    ctx.moveTo(xOf(this.segments[0].startKm), top + plotH);
    for (let i = 0; i < this.segments.length; i++) {
      const s = this.segments[i];
      ctx.lineTo(xOf((s.startKm + s.endKm) / 2), yElev(s.elevM));
    }
    ctx.lineTo(xOf(this.segments[this.segments.length - 1].endKm), top + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < this.segments.length; i++) {
      const s = this.segments[i];
      const px = xOf((s.startKm + s.endKm) / 2);
      const py = yElev(s.elevM);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4. Truck speed overlay curve
    ctx.beginPath();
    for (let i = 0; i < this.segments.length; i++) {
      const s = this.segments[i];
      const px = xOf((s.startKm + s.endKm) / 2);
      const py = ySpeed(s.truckSpeedKmh);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#0F766E';
    ctx.lineWidth = 1.65;
    ctx.stroke();

    // 5. X-axis KM ticks & Turnaround marker
    const stepCandidates = [5, 10, 20, 25, 50, 100, 150, 200, 300, 500];
    const kmStep = stepCandidates.find((st) => totalKm / st <= 9) || 500;
    ctx.fillStyle = '#64748B';
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let km = 0; km <= totalKm + 0.01; km += kmStep) {
      const x = xOf(km);
      ctx.fillText(`${Math.round(km)} km`, x, height - 8);
    }

    if (this.turnaroundKm > 0 && this.turnaroundKm < totalKm) {
      const tx = xOf(this.turnaroundKm);
      ctx.save();
      ctx.strokeStyle = '#7C3AED';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(tx, top);
      ctx.lineTo(tx, top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#5B21B6';
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TURNAROUND · RETURN (FRO)', tx, top + 11);
      ctx.restore();
    }

    // 6. Hover crosshair & marker dots
    if (this.hoverIdx >= 0 && this.segments[this.hoverIdx]) {
      const s = this.segments[this.hoverIdx];
      const hx = xOf((s.startKm + s.endKm) / 2);
      const hyE = yElev(s.elevM);
      const hyS = ySpeed(s.truckSpeedKmh);

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, top);
      ctx.lineTo(hx, top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(hx, hyE, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0F766E';
      ctx.beginPath();
      ctx.arc(hx, hyS, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}
