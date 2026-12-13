// Rebuild normalized face and fit correspondences for the approved whole-look studies.
import Foundation
import Vision

let directory = URL(fileURLWithPath:CommandLine.arguments[1])
var cast = [String: Any]()
for district in ["home","foundry","after-hours","fieldnotes","out-there","shared"] {
    for i in 1...(district=="shared" ? 2 : 4) {
    let id=String(format:"%@-%02d",district,i)
    let path=directory.appendingPathComponent(district+"/"+id+".webp")
    guard FileManager.default.fileExists(atPath:path.path) else { continue }
    let faces = VNDetectFaceLandmarksRequest()
    let bodies = VNDetectHumanBodyPoseRequest()
    try VNImageRequestHandler(url:path).perform([faces,bodies])
    var record = [String: Any]()
    let candidates = (faces.results ?? []).filter{ $0.landmarks?.nose != nil && $0.landmarks?.leftEye != nil && $0.landmarks?.rightEye != nil }
    if let face=candidates.max(by:{$0.boundingBox.width<$1.boundingBox.width}),let landmarks=face.landmarks {
        let rect=face.boundingBox
        var values=[String:[[Double]]]()
        for (k,v) in [("jaw",landmarks.faceContour),("leftEye",landmarks.leftEye),("rightEye",landmarks.rightEye),("leftBrow",landmarks.leftEyebrow),("rightBrow",landmarks.rightEyebrow),("nose",landmarks.nose),("noseCrest",landmarks.noseCrest),("mouth",landmarks.outerLips)] {
            values[k]=v?.normalizedPoints.map{[rect.minX+$0.x*rect.width,1-rect.minY-$0.y*rect.height]}
        }
        record["face"]=values
    }
    var poses=[[String:[Double]]]()
    for pose in bodies.results ?? [] {
        var joints=[String:[Double]]()
        for (k,joint) in [("LS",VNHumanBodyPoseObservation.JointName.leftShoulder),("RS",.rightShoulder),("LH",.leftHip),("RH",.rightHip),("LK",.leftKnee),("RK",.rightKnee),("NK",.neck),("RT",.root)] {
            if let p=try? pose.recognizedPoint(joint), p.confidence>0.10 {
                joints[k]=[Double(p.x),1-Double(p.y)]
            }
        }
        if joints["LK"] != nil && joints["LS"] != nil && joints["RH"] != nil { poses.append(joints) }
    }
    let sorted = poses.sorted { ($0["NK"]?.first ?? 2)<($1["NK"]?.first ?? 2) }
    let use = (id=="fieldnotes-03" || id=="out-there-04") ? [1,2] : [0,1]
    record["panels"] = use.map { i -> [Double] in
        let body=sorted[i], sh=body["NK"]!, hips=body["RT"]!
        let width=abs(body["LS"]![0]-body["RS"]![0])
        return [sh[0],sh[1]+0.006,hips[1]+0.029,width*1.03,width*0.99]
    }
    cast[id]=record
    }
}
try JSONSerialization.data(withJSONObject:cast,options:[.sortedKeys]).write(to:URL(fileURLWithPath:CommandLine.arguments[2]))
