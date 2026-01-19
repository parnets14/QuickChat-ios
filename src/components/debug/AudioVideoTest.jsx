import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { RTCView, mediaDevices } from 'react-native-webrtc';
import ringtoneService from '../../services/ringtoneService';
import audioRoutingService from '../../services/audioRoutingService';

/**
 * Audio/Video Test Component
 * Use this to debug audio and video issues
 */
const AudioVideoTest = () => {
  const [localStream, setLocalStream] = useState(null);
  const [testResults, setTestResults] = useState([]);
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);

  const addResult = (test, status, details) => {
    const result = {
      test,
      status,
      details,
      timestamp: new Date().toLocaleTimeString(),
    };
    setTestResults(prev => [result, ...prev]);
    console.log(`${status === 'pass' ? '✅' : '❌'} ${test}:`, details);
  };

  // Test microphone access
  const testMicrophone = async () => {
    try {
      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      const audioTracks = stream.getAudioTracks();
      addResult('Microphone', 'pass', {
        tracks: audioTracks.length,
        enabled: audioTracks[0]?.enabled,
        label: audioTracks[0]?.label,
      });

      // Stop the stream
      stream.getTracks().forEach(track => track.stop());
    } catch (error) {
      addResult('Microphone', 'fail', error.message);
    }
  };

  // Test camera access
  const testCamera = async () => {
    try {
      const stream = await mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user' },
      });

      const videoTracks = stream.getVideoTracks();
      addResult('Camera', 'pass', {
        tracks: videoTracks.length,
        enabled: videoTracks[0]?.enabled,
        label: videoTracks[0]?.label,
      });

      setLocalStream(stream);
    } catch (error) {
      addResult('Camera', 'fail', error.message);
    }
  };

  // Test audio + video together
  const testAudioVideo = async () => {
    try {
      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: 'user' },
      });

      const audioTracks = stream.getAudioTracks();
      const videoTracks = stream.getVideoTracks();

      addResult('Audio + Video', 'pass', {
        audioTracks: audioTracks.length,
        videoTracks: videoTracks.length,
        streamActive: stream.active,
        streamId: stream.id,
      });

      setLocalStream(stream);
    } catch (error) {
      addResult('Audio + Video', 'fail', error.message);
    }
  };

  // Test ringtone
  const testRingtone = () => {
    try {
      ringtoneService.startRingtone();
      addResult('Ringtone', 'pass', 'Playing for 3 seconds');

      setTimeout(() => {
        ringtoneService.stopRingtone();
        addResult('Ringtone', 'pass', 'Stopped');
      }, 3000);
    } catch (error) {
      addResult('Ringtone', 'fail', error.message);
    }
  };

  // Test speaker toggle
  const testSpeaker = async () => {
    try {
      await audioRoutingService.initializeAudioRouting('audio');
      const newState = await audioRoutingService.toggleSpeaker();
      setIsSpeakerOn(newState);
      addResult('Speaker Toggle', 'pass', { speakerOn: newState });
    } catch (error) {
      addResult('Speaker Toggle', 'fail', error.message);
    }
  };

  // Stop all streams
  const stopStreams = () => {
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      setLocalStream(null);
      addResult('Stop Streams', 'pass', 'All tracks stopped');
    }
  };

  // Clear results
  const clearResults = () => {
    setTestResults([]);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [localStream]);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Audio/Video Test</Text>

      {/* Test Buttons */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.button} onPress={testMicrophone}>
          <Text style={styles.buttonText}>Test Microphone</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.button} onPress={testCamera}>
          <Text style={styles.buttonText}>Test Camera</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.button} onPress={testAudioVideo}>
          <Text style={styles.buttonText}>Test Audio + Video</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.button} onPress={testRingtone}>
          <Text style={styles.buttonText}>Test Ringtone</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.button} onPress={testSpeaker}>
          <Text style={styles.buttonText}>
            Test Speaker {isSpeakerOn ? '(ON)' : '(OFF)'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.stopButton]}
          onPress={stopStreams}>
          <Text style={styles.buttonText}>Stop Streams</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.clearButton]}
          onPress={clearResults}>
          <Text style={styles.buttonText}>Clear Results</Text>
        </TouchableOpacity>
      </View>

      {/* Video Preview */}
      {localStream && (
        <View style={styles.videoContainer}>
          <Text style={styles.subtitle}>Video Preview:</Text>
          <RTCView
            streamURL={localStream.toURL()}
            style={styles.video}
            objectFit="cover"
            mirror={true}
          />
        </View>
      )}

      {/* Test Results */}
      <View style={styles.resultsContainer}>
        <Text style={styles.subtitle}>Test Results:</Text>
        {testResults.map((result, index) => (
          <View
            key={index}
            style={[
              styles.resultItem,
              result.status === 'pass' ? styles.passItem : styles.failItem,
            ]}>
            <Text style={styles.resultTest}>
              {result.status === 'pass' ? '✅' : '❌'} {result.test}
            </Text>
            <Text style={styles.resultTime}>{result.timestamp}</Text>
            <Text style={styles.resultDetails}>
              {typeof result.details === 'object'
                ? JSON.stringify(result.details, null, 2)
                : result.details}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  buttonContainer: {
    marginBottom: 16,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  stopButton: {
    backgroundColor: '#FF3B30',
  },
  clearButton: {
    backgroundColor: '#8E8E93',
  },
  buttonText: {
    color: 'white',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
  },
  videoContainer: {
    marginBottom: 16,
  },
  video: {
    width: '100%',
    height: 300,
    backgroundColor: '#000',
    borderRadius: 8,
  },
  resultsContainer: {
    marginBottom: 32,
  },
  resultItem: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  passItem: {
    backgroundColor: '#D4EDDA',
    borderColor: '#28A745',
    borderWidth: 1,
  },
  failItem: {
    backgroundColor: '#F8D7DA',
    borderColor: '#DC3545',
    borderWidth: 1,
  },
  resultTest: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  resultTime: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  resultDetails: {
    fontSize: 14,
    fontFamily: 'monospace',
  },
});

export default AudioVideoTest;
