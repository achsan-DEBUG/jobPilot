using System;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;

public static class CvSandbox
{
    [StructLayout(LayoutKind.Sequential)]
    struct SecurityCapabilities { public IntPtr Sid, Capabilities; public uint Count, Reserved; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct StartupInfo
    {
        public int Size; public string Reserved, Desktop, Title;
        public uint X, Y, Width, Height, XChars, YChars, Fill, Flags;
        public ushort Show, ReservedSize; public IntPtr ReservedBytes, Input, Output, Error;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct StartupInfoEx { public StartupInfo Info; public IntPtr Attributes; }
    [StructLayout(LayoutKind.Sequential)]
    struct ProcessInfo { public IntPtr Process, Thread; public uint Id, ThreadId; }
    [StructLayout(LayoutKind.Sequential)]
    struct BasicLimits
    {
        public long ProcessTime, JobTime; public uint Flags;
        public UIntPtr MinWorkingSet, MaxWorkingSet; public uint ActiveProcesses;
        public UIntPtr Affinity; public uint Priority, Scheduling;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct IoCounters { public ulong Read, Write, Other, ReadBytes, WriteBytes, OtherBytes; }
    [StructLayout(LayoutKind.Sequential)]
    struct ExtendedLimits
    {
        public BasicLimits Basic; public IoCounters Io;
        public UIntPtr ProcessMemory, JobMemory, PeakProcessMemory, PeakJobMemory;
    }
    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int CreateAppContainerProfile(string name, string display, string description,
        IntPtr capabilities, uint count, out IntPtr sid);
    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int DeleteAppContainerProfile(string name);
    [DllImport("advapi32.dll")] static extern IntPtr FreeSid(IntPtr sid);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool InitializeProcThreadAttributeList(IntPtr list, int count, int flags, ref IntPtr size);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool UpdateProcThreadAttribute(IntPtr list, uint flags, IntPtr attribute,
        IntPtr value, IntPtr size, IntPtr previous, IntPtr returned);
    [DllImport("kernel32.dll")] static extern void DeleteProcThreadAttributeList(IntPtr list);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CreateProcess(string application, StringBuilder command, IntPtr processSecurity,
        IntPtr threadSecurity, bool inherit, uint flags, IntPtr environment, string directory,
        ref StartupInfoEx startup, out ProcessInfo process);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr CreateJobObject(IntPtr security, string name);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetInformationJobObject(IntPtr job, int kind, ref ExtendedLimits limits, int size);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll", SetLastError = true)] static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process, out uint code);
    [DllImport("kernel32.dll")] static extern bool TerminateJobObject(IntPtr job, uint code);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr process, uint code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

    static void Check(bool ok) { if (!ok) throw new Win32Exception(Marshal.GetLastWin32Error()); }
    static string Quote(string value)
    {
        var result = new StringBuilder("\"");
        int slashes = 0;
        foreach (char c in value)
        {
            if (c == '\\') { slashes++; continue; }
            result.Append('\\', c == '"' ? slashes * 2 + 1 : slashes);
            result.Append(c); slashes = 0;
        }
        return result.Append('\\', slashes * 2).Append('"').ToString();
    }
    static void Access(string path, SecurityIdentifier sid, FileSystemRights rights, bool add)
    {
        var directory = new DirectoryInfo(path);
        var acl = directory.GetAccessControl();
        var rule = new FileSystemAccessRule(sid, rights,
            InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit,
            PropagationFlags.None, AccessControlType.Allow);
        if (add) acl.AddAccessRule(rule); else acl.RemoveAccessRuleSpecific(rule);
        directory.SetAccessControl(acl);
    }
    static long OutputSize(string directory)
    {
        long total = 0;
        foreach (string file in Directory.EnumerateFiles(directory, "*", SearchOption.AllDirectories))
        {
            var info = new FileInfo(file);
            if ((info.Attributes & FileAttributes.ReparsePoint) != 0)
                throw new IOException("Reparse points are not permitted.");
            total += info.Length;
            if (total > 32L * 1024 * 1024) break;
        }
        return total;
    }

    public static int Run(string runtime, string workspace, string executable, string[] arguments,
        string[] environment, int timeoutSeconds)
    {
        string name = "JobPilot.CV." + Guid.NewGuid().ToString("N");
        IntPtr sid = IntPtr.Zero, attributes = IntPtr.Zero, capabilities = IntPtr.Zero,
            environmentBlock = IntPtr.Zero, job = IntPtr.Zero;
        ProcessInfo process = new ProcessInfo();
        bool profile = false, runtimeAccess = false, workspaceAccess = false;
        try
        {
            int hr = CreateAppContainerProfile(name, name, "Isolated CV compilation", IntPtr.Zero, 0, out sid);
            Marshal.ThrowExceptionForHR(hr); profile = true;
            var identity = new SecurityIdentifier(sid);
            Access(runtime, identity, FileSystemRights.ReadAndExecute, true); runtimeAccess = true;
            Access(workspace, identity, FileSystemRights.Modify, true); workspaceAccess = true;
            IntPtr size = IntPtr.Zero;
            InitializeProcThreadAttributeList(IntPtr.Zero, 1, 0, ref size);
            attributes = Marshal.AllocHGlobal(size);
            Check(InitializeProcThreadAttributeList(attributes, 1, 0, ref size));
            var security = new SecurityCapabilities { Sid = sid };
            capabilities = Marshal.AllocHGlobal(Marshal.SizeOf(security));
            Marshal.StructureToPtr(security, capabilities, false);
            Check(UpdateProcThreadAttribute(attributes, 0, new IntPtr(0x20009), capabilities,
                new IntPtr(Marshal.SizeOf(security)), IntPtr.Zero, IntPtr.Zero));
            var startup = new StartupInfoEx { Attributes = attributes };
            startup.Info.Size = Marshal.SizeOf(startup);
            environmentBlock = Marshal.StringToHGlobalUni(string.Join("\0", environment) + "\0\0");
            var command = new StringBuilder(Quote(executable));
            foreach (string argument in arguments) command.Append(' ').Append(Quote(argument));
            job = CreateJobObject(IntPtr.Zero, null);
            Check(job != IntPtr.Zero);
            var limits = new ExtendedLimits();
            // Kill every descendant if the launcher exits; enforce a process count and total memory cap.
            limits.Basic.Flags = 0x2000 | 0x200 | 0x8;
            limits.Basic.ActiveProcesses = 12;
            limits.JobMemory = new UIntPtr(512UL * 1024 * 1024);
            Check(SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(limits)));
            Check(CreateProcess(executable, command, IntPtr.Zero, IntPtr.Zero, false,
                0x80000 | 0x400 | 0x4 | 0x08000000, environmentBlock, workspace, ref startup, out process));
            Check(AssignProcessToJobObject(job, process.Process));
            Check(ResumeThread(process.Thread) != uint.MaxValue);
            DateTime deadline = DateTime.UtcNow.AddSeconds(timeoutSeconds);
            while (WaitForSingleObject(process.Process, 200) == 0x102)
            {
                if (DateTime.UtcNow >= deadline) { TerminateJobObject(job, 124); return 124; }
                if (OutputSize(workspace) > 32L * 1024 * 1024)
                { TerminateJobObject(job, 125); return 125; }
            }
            Check(GetExitCodeProcess(process.Process, out uint code));
            if (OutputSize(workspace) > 32L * 1024 * 1024) return 125;
            return code == 0xC0000017 || code == 0xC000012D ? 125 : unchecked((int)code);
        }
        finally
        {
            if (job != IntPtr.Zero) { TerminateJobObject(job, 126); CloseHandle(job); }
            if (process.Process != IntPtr.Zero) { TerminateProcess(process.Process, 126); CloseHandle(process.Process); }
            if (process.Thread != IntPtr.Zero) CloseHandle(process.Thread);
            if (attributes != IntPtr.Zero) { DeleteProcThreadAttributeList(attributes); Marshal.FreeHGlobal(attributes); }
            if (capabilities != IntPtr.Zero) Marshal.FreeHGlobal(capabilities);
            if (environmentBlock != IntPtr.Zero) Marshal.FreeHGlobal(environmentBlock);
            if (sid != IntPtr.Zero)
            {
                var identity = new SecurityIdentifier(sid);
                if (workspaceAccess) Access(workspace, identity, FileSystemRights.Modify, false);
                if (runtimeAccess) Access(runtime, identity, FileSystemRights.ReadAndExecute, false);
                FreeSid(sid);
            }
            if (profile) Marshal.ThrowExceptionForHR(DeleteAppContainerProfile(name));
        }
    }
}
