/*
 * Verse-by-verse Quran audio.
 *
 * Arabic is streamed from Quran Foundation (verses.quran.com) under its developer
 * terms: credit it and the reciter, never rehost or keep the files. English is
 * QuranEnc.com's recording of the same Rowwad translation shown on screen.
 * One <audio> element is reused, because phones only let a page keep playing
 * through an element the person started with a tap.
 */
(function () {
  "use strict";
  var RECITERS = {
    alafasy: ["Mishari Rashid al-Afasy", "Alafasy/mp3"],
    minshawi: ["Mohamed Siddiq al-Minshawi", "Minshawi/Murattal/mp3"],
    abdulbaset: ["AbdulBaset AbdulSamad", "AbdulBaset/Murattal/mp3"],
  };
  var audio = null, ahead = null, now = null, options = { mode: "ar", reciter: "alafasy" }, listener = function () {};

  function pad(n) { return String(n).padStart(3, "0"); }
  function url(lang, surah, ayah) {
    var file = pad(surah) + pad(ayah) + ".mp3";
    return lang === "en" ? "https://d.quranenc.com/data/audio/english_rwwad/" + file : "https://verses.quran.com/" + RECITERS[options.reciter][1] + "/" + file;
  }
  // The clips for one verse. A surah read from its start opens with the Bismillah,
  // which the recordings keep separate (Al-Faatiha includes it; At-Tawba has none).
  function clips(surah, ayah) {
    var list = [];
    if (options.mode !== "en") {
      if (ayah === 1 && surah !== 1 && surah !== 9) list.push(url("ar", 1, 1));
      list.push(url("ar", surah, ayah));
    }
    if (options.mode !== "ar") list.push(url("en", surah, ayah));
    return list;
  }
  function tell(error) { listener({ surah: now && now.surah, ayah: now ? now.ayah : null, playing: Boolean(now && now.playing), error: error || "" }); }

  function start() {
    if (!audio) {
      audio = new Audio();
      audio.addEventListener("ended", advance);
      audio.addEventListener("error", function () { if (now && now.playing) { now.playing = false; tell("The audio couldn’t play. It needs an internet connection."); } });
      audio.addEventListener("pause", function () { if (now && now.playing && !audio.ended) { now.playing = false; tell(); } });
      audio.addEventListener("play", function () { if (now && !now.playing) { now.playing = true; tell(); } });
      ahead = new Audio(); ahead.preload = "auto";
    }
    now.playing = true;
    audio.src = now.clips[now.step];
    var played = audio.play();
    if (played && played.catch) played.catch(function (error) { if (error.name === "NotAllowedError" && now) { now.playing = false; tell(); } });
    var next = now.clips[now.step + 1] || (now.ayah < now.count ? clips(now.surah, now.ayah + 1)[0] : null);
    if (next) ahead.src = next;
    session(); tell();
  }
  function advance() {
    if (!now) return;
    if (now.step + 1 < now.clips.length) { now.step++; return start(); }
    if (now.ayah < now.count) return at(now.ayah + 1);
    stop();
  }
  function at(ayah) { now.ayah = ayah; now.step = 0; now.clips = clips(now.surah, ayah); start(); }
  function play(place) { now = { surah: place.surah, count: place.count, name: place.name, playing: true }; at(place.ayah); }
  function toggle() {
    if (!now) return;
    if (now.playing) audio.pause();
    else if (audio.error) start();
    else audio.play().catch(function () {});
  }
  function move(step) { if (now && now.ayah + step >= 1 && now.ayah + step <= now.count) at(now.ayah + step); }
  function stop() { if (!now) return; now = null; audio.pause(); audio.removeAttribute("src"); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "none"; tell(); }

  // Lock screen and headphone controls.
  function session() {
    if (!("mediaSession" in navigator) || !window.MediaMetadata) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: now.name + ", verse " + now.ayah, artist: options.mode === "en" ? "Rowwad Translation Center" : RECITERS[options.reciter][0], album: "The Quran", artwork: [{ src: "/favicon.svg" }] });
    [["play", toggle], ["pause", toggle], ["nexttrack", function () { move(1); }], ["previoustrack", function () { move(-1); }]].forEach(function (p) { try { navigator.mediaSession.setActionHandler(p[0], p[1]); } catch (error) { /* not supported here */ } });
  }

  window.DhikrPlayer = {
    RECITERS: RECITERS, play: play, toggle: toggle, move: move, stop: stop, clips: clips,
    current: function () { return now; },
    on: function (fn) { listener = fn; },
    set: function (next) { options = { mode: next.mode, reciter: next.reciter }; if (now) { var was = now.playing; at(now.ayah); if (!was) audio.pause(); } },
  };
})();
