const SERVICE_UUID  = '7aebf330-6cb1-46e4-b23b-7cc2262c605e'
const CLI_CHAR_UUID = '2291c4b6-5d7f-4477-a88b-b266edb97142'

let bleDevice = null
let cliChar = null

const frames = ['buzz-frame', 'kettlekeys-frame', 'terminal-frame']

function broadcastToIframes(msg) {
  frames.forEach(id => {
    const f = document.getElementById(id)
    if (f && f.contentWindow) f.contentWindow.postMessage(msg, '*')
  })
}

// ─── NEW CODE: Built-in Hardware Melodies Database ──────────────────────────
const BUILTIN_MELODIES = {
  'buz chime': [
    { note: "C6", duration: 150 },
    { note: "F5", duration: 167 }
  ],
  'buz sos': [
    { note: "B4", duration: 83 }, { note: "REST", duration: 120 },
    { note: "B4", duration: 72 }, { note: "REST", duration: 95 },
    { note: "B4", duration: 90 }, { note: "REST", duration: 145 },
    { note: "B4", duration: 239 }, { note: "REST", duration: 212 },
    { note: "B4", duration: 232 }, { note: "REST", duration: 204 },
    { note: "B4", duration: 226 }, { note: "REST", duration: 235 },
    { note: "B4", duration: 99 },  { note: "REST", duration: 84 },
    { note: "B4", duration: 118 }, { note: "REST", duration: 86 },
    { note: "B4", duration: 151 }
  ],
  'buz rick': [
    { note: "C4", duration: 160 }, { note: "REST", duration: 160 },
    { note: "D4", duration: 170 }, { note: "REST", duration: 160 },
    { note: "F4", duration: 160 }, { note: "D4", duration: 160 },
    { note: "A4", duration: 170 }, { note: "REST", duration: 173 },
    { note: "A4", duration: 339 }, { note: "REST", duration: 166 },
    { note: "G4", duration: 799 }, { note: "REST", duration: 323 },
    { note: "C4", duration: 201 }, { note: "D4", duration: 198 },
    { note: "REST", duration: 161 }, { note: "F4", duration: 164 },
    { note: "D4", duration: 210 }, { note: "REST", duration: 46 },
    { note: "G4", duration: 369 }, { note: "REST", duration: 166 },
    { note: "G4", duration: 454 }, { note: "REST", duration: 55 },
    { note: "F4", duration: 927 }
  ],
};

let activeHardwarePlaybackTimeout = null;
let currentActiveHardwareNotes = [];

function stopHardwareAnimation() {
  if (activeHardwarePlaybackTimeout) clearTimeout(activeHardwarePlaybackTimeout);
  
  // Clear any visually hanging keys on the virtual keyboard
  currentActiveHardwareNotes.forEach(note => {
    const f = document.getElementById('kettlekeys-frame');
    if (f && f.contentWindow) {
      f.contentWindow.postMessage({ type: 'hardware-keyup', note: note }, '*');
    }
  });
  currentActiveHardwareNotes = [];
  
  // Update state across row items
  const bFrame = document.getElementById('buzz-frame');
  if (bFrame && bFrame.contentWindow) {
    bFrame.contentWindow.postMessage({ type: 'midi-state-change', state: 'stopped' }, '*');
  }
}

function animateHardwareMelody(cmd) {
  stopHardwareAnimation();
  
  const melody = BUILTIN_MELODIES[cmd];
  if (!melody) return;

  const bFrame = document.getElementById('buzz-frame');
  if (bFrame && bFrame.contentWindow) {
    bFrame.contentWindow.postMessage({ type: 'midi-state-change', state: 'playing' }, '*');
  }

  let currentStep = 0;

  function runNextStep() {
    if (currentStep >= melody.length) {
      stopHardwareAnimation();
      return;
    }

    const { note, duration } = melody[currentStep];
    const kFrame = document.getElementById('kettlekeys-frame');

    if (note !== 'REST' && kFrame && kFrame.contentWindow) {
      kFrame.contentWindow.postMessage({ type: 'hardware-keydown', note: note, duration: duration }, '*');
      currentActiveHardwareNotes.push(note);

      setTimeout(() => {
        if (kFrame && kFrame.contentWindow) {
          kFrame.contentWindow.postMessage({ type: 'hardware-keyup', note: note }, '*');
        }
        currentActiveHardwareNotes = currentActiveHardwareNotes.filter(n => n !== note);
      }, duration);
    }

    currentStep++;
    activeHardwarePlaybackTimeout = setTimeout(runNextStep, duration);
  }

  runNextStep();
}
// ─── END OF NEW MELODY HOOKS ─────────────────────────────────────────────────

document.addEventListener('click', async (e) => {
  const targetBtn = e.target.closest('#connect-btn')
  if (!targetBtn) return

  const statusText = document.getElementById('status')
  if (!statusText) return

  try {
    if (!navigator.bluetooth) throw new Error('Web Bluetooth not supported in this browser.')
    
    bleDevice = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: 'EKG-' }, { namePrefix: 'Stagg' }, { namePrefix: 'Fellow' }],
      optionalServices: [SERVICE_UUID]
    })
    
    targetBtn.textContent = 'Connecting…'
    targetBtn.classList.add('is-connecting')

    const server = await bleDevice.gatt.connect()
    const service = await server.getPrimaryService(SERVICE_UUID)
    cliChar = await service.getCharacteristic(CLI_CHAR_UUID)

    if (cliChar.properties.notify) {
      await cliChar.startNotifications();
      cliChar.addEventListener('characteristicvaluechanged', (event) => {
        const decoder = new TextDecoder();
        const textReceived = decoder.decode(event.target.value);
        console.log(`received: ${textReceived}`)
        broadcastToIframes({ type: 'hardware-response', text: textReceived });
      });
    }

    const container = document.getElementById('ble-control')
    if (container) container.style.display = 'none'
    targetBtn.style.display = 'none'

    broadcastToIframes({ type: 'connected', name: bleDevice.name })

    bleDevice.addEventListener('gattserverdisconnected', () => {
      cliChar = null
      if (container) container.style.display = 'block'
        targetBtn.style.display = 'inline-block'
        targetBtn.textContent = 'Connect Kettle'
        targetBtn.classList.remove('is-connecting')
        broadcastToIframes({ type: 'disconnected' })
        stopHardwareAnimation();
    })
  } catch (err) {
        console.error(err)
        targetBtn.textContent = 'Connect Failed'
        targetBtn.classList.remove('is-connecting')

        setTimeout(() => { targetBtn.textContent = 'Connect Kettle' }, 3000)
  }
})

window.addEventListener('message', async (e) => {
  if (e.data.type === 'resize' && e.data.id) {
    const targetIframe = document.getElementById(e.data.id);
    if (targetIframe) {
      targetIframe.style.height = e.data.height + 'px';
    }
  }

  if (e.data.type === 'cmd') {
    // Intercept built-in hardware tunes to fire visualization timers parallel to hardware execution
    if (e.data.cmd === 'buz stop') {
      stopHardwareAnimation();
    } else if (['buz chime', 'buz sos', 'buz rick', 'buz microtonal'].includes(e.data.cmd)) {
      animateHardwareMelody(e.data.cmd);
    }

    if (cliChar) {
        try {
            await cliChar.writeValueWithResponse(new TextEncoder().encode(e.data.cmd + '\r\n'));
        } catch (err) {}
    }
  }

  if (e.data.type === 'keydown' || e.data.type === 'keyup') {
    const f = document.getElementById('kettlekeys-frame')
    if (f && f.contentWindow) f.contentWindow.postMessage(e.data, '*')
  }

  if (['play-midi-url', 'play-midi-data', 'pause-midi', 'resume-midi', 'stop-midi', 'play-builtin-visual', 'stop-builtin-visual'].includes(e.data.type)) {
    const f = document.getElementById('kettlekeys-frame')
    if (f && f.contentWindow) f.contentWindow.postMessage(e.data, '*')
  }

  if (e.data.type === 'midi-state-change') {
    const f = document.getElementById('buzz-frame')
    if (f && f.contentWindow) f.contentWindow.postMessage(e.data, '*')
  }
})

document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

  const f = document.getElementById('kettlekeys-frame')

  if (f && f.contentWindow) {
    f.contentWindow.postMessage({ type: 'keydown', key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey }, '*')
  }
})

document.addEventListener('keyup', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

  const f = document.getElementById('kettlekeys-frame')

  if (f && f.contentWindow) {
    f.contentWindow.postMessage({ type: 'keyup', key: e.key }, '*')
  }
})
