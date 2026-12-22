export function voicePaceInstruction(pace = 'normal', setting = 'AGENT_TALK_VOICE_PACE') {
  switch (pace) {
    case 'normal': return '';
    case 'slow': return ' Speak slowly and clearly, at a measured pace.';
    case 'fast': return ' Speak quickly and clearly, without rushing important details.';
    default: throw Error(`${setting} must be slow, normal, or fast.`);
  }
}
