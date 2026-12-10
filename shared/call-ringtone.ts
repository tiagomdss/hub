export function playCallChime(context:AudioContext){
  const nodes:OscillatorNode[]=[]
  for(const offset of [0,.32])for(const frequency of [520,660]){
    const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime+offset
    oscillator.type='sine';oscillator.frequency.value=frequency
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.025,start+.025);gain.gain.setValueAtTime(.025,start+.16);gain.gain.linearRampToValueAtTime(0,start+.23)
    oscillator.connect(gain);gain.connect(context.destination)
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()}
    oscillator.start(start);oscillator.stop(start+.24);nodes.push(oscillator)
  }
  return ()=>{for(const node of nodes){try{node.stop()}catch{/* Already ended. */}node.disconnect()}}
}
