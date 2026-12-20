---
title: Rickrolled by an electric kettle
date: 2026-12-19
tags: [music, kettle]
excerpt: Turn your Fellow Stagg EKG Pro into a synthesizer
published: true
---

The [Fellow Stagg EKG Pro](https://fellowproducts.com/products/stagg-ekg-electric-pour-over-kettle) kettle can turn into a synthesizer if you send it a lot of network traffic. Connect to it with Bluetooth in Chrome on a desktop computer to play its built-in chimes, send it MIDI, or play it like a piano with your keyboard and mouse. Fellow even lets you rickroll yourself from a command: `http://<kettle>/cli?cmd=buz+rick`.

<audio alt="fellow stagg ekg pro piezo buzzer playing rick astely's never gonna give you up" controls src="/audio/posts/kettle/rickroll.wav"></audio>

<div id="ble-control" style="background: transparent; padding: 1.5rem; border-radius: 16px; border: 4px solid #2d2d2d; text-align: center; margin-bottom: 2rem;">
  <button id="connect-btn" class="connect-button">Connect Kettle</button>
  <p id="status" style="margin-top: 1rem; font-weight: bold; display: none;"></p>
</div>

<iframe
    id="buzz-frame"
    src="/content/kettle/buzz.html"
    allow="bluetooth"
    scrolling="no"
    style="width: 100%; border: 4px solid #2d2d2d; border-radius: 16px; background: #1a1a1a; height: 180px; transition: height 0.3s ease-in-out;">
</iframe>

<iframe
    id="kettlekeys-frame"
    src="/content/kettle/kettlekeys.html"
    allow="bluetooth"
    allowfullscreen
    scrolling="no"
    style="width: 100%; border: 4px solid #2d2d2d; border-radius: 16px; background: #1a1a1a; height: 280px; transition: height 0.3s ease-in-out;">
</iframe>

---

<details open><summary>Bonus photo</summary>

Playing directly to the kettle via serial with a USB-to-TTL adapter.

<img alt="jumper wires connected to ESP32 microcontroller" src="/images/posts/kettle/board.png" />

</details>
