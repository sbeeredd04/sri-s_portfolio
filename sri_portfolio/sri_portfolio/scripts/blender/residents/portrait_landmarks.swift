// Offline registration of facial landmarks from the fictional, generated character studies.
import Foundation
import Vision
import AppKit

let input = URL(fileURLWithPath: CommandLine.arguments[1])
var result = [String: Any]()
let headSheets = CommandLine.arguments.dropFirst(3).first == "--heads"
for district in headSheets ? ["POR"] : ["home","foundry","after-hours","fieldnotes","out-there","shared"] {
    let numbers = headSheets ? Array(1...6) : district == "shared" ? [15,16] : Array(10...17)
    for n in numbers {
        let key = String(format: headSheets ? "%@-%02d" : "%@/%02d",district,n)
        let file = input.appendingPathComponent(key+".webp")
        let request = VNDetectFaceLandmarksRequest()
        do {
            try VNImageRequestHandler(url:file).perform([request])
        } catch { continue }
        let candidates = (request.results ?? []).filter { $0.landmarks?.leftEye != nil && $0.landmarks?.rightEye != nil && (!headSheets || $0.boundingBox.midX < 0.26) }
        guard let face = candidates.max(by: { $0.boundingBox.width < $1.boundingBox.width }), let landmarks = face.landmarks else {continue}
        let rect = face.boundingBox
        var data = [String: [[Double]]]()
        for (name,points) in [("jaw",landmarks.faceContour),("leftEye",landmarks.leftEye),("rightEye",landmarks.rightEye),("leftBrow",landmarks.leftEyebrow),("rightBrow",landmarks.rightEyebrow),("nose",landmarks.nose),("noseCrest",landmarks.noseCrest),("mouth",landmarks.outerLips)] {
            data[name] = points?.normalizedPoints.map{[rect.minX + $0.x*rect.width, 1-(rect.minY + $0.y*rect.height)]}
        }
        result[key] = data
    }
}
let output = try JSONSerialization.data(withJSONObject:result, options:[.sortedKeys])
try output.write(to:URL(fileURLWithPath:CommandLine.arguments[2]))
