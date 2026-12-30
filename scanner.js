export class BarcodeScanner{
  constructor(video,onDetected,onStatus){
    this.video=video;this.onDetected=onDetected;this.onStatus=onStatus;
    this.stream=null;this.detector=null;this.running=false;this.lastValue="";this.lastAt=0;this.torch=false;
  }
  async start(){
    if(!("BarcodeDetector" in window))throw new Error("This browser does not support the native BarcodeDetector API. Use manual barcode entry or a supported Android browser.");
    const supported=await BarcodeDetector.getSupportedFormats();
    const wanted=["ean_13","ean_8","upc_a","upc_e","code_128"];
    const formats=wanted.filter(f=>supported.includes(f));
    if(!formats.length)throw new Error("No supported product barcode formats were found in this browser.");
    this.detector=new BarcodeDetector({formats});
    this.stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
    this.video.srcObject=this.stream;await this.video.play();this.running=true;
    this.onStatus?.("Camera ready. Hold the barcode steady.");
    this.loop();
  }
  async loop(){
    if(!this.running)return;
    try{
      if(this.video.readyState>=2){
        const codes=await this.detector.detect(this.video);
        if(codes.length){
          const value=codes[0].rawValue,now=Date.now();
          if(value && (value!==this.lastValue||now-this.lastAt>2500)){
            this.lastValue=value;this.lastAt=now;this.onDetected(value);
          }
        }
      }
    }catch(e){this.onStatus?.("Could not read this barcode. Try better lighting or enter it manually.");}
    if(this.running)requestAnimationFrame(()=>this.loop());
  }
  async toggleTorch(){
    const track=this.stream?.getVideoTracks()[0];if(!track)throw new Error("Camera is not active.");
    const caps=track.getCapabilities?.();if(!caps?.torch)throw new Error("Flashlight control is not available on this device.");
    this.torch=!this.torch;await track.applyConstraints({advanced:[{torch:this.torch}]});return this.torch;
  }
  stop(){
    this.running=false;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.video.srcObject=null;this.torch=false;
  }
}
